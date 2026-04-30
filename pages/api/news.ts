import type { NextApiRequest, NextApiResponse } from "next";

export interface Article {
  title: string;
  summary: string;
  imageUrl: string | null;
  link: string;
  date: string;
  source: "YTN사이언스" | "사이언스타임즈";
  category: string;
  isPopular?: boolean;
}

let cache: { data: Article[]; fetchedAt: number } | null = null;
const CACHE_TTL = 60 * 60 * 1000;
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

function guessCategory(title: string): string {
  if (/우주|달|화성|별|천문|망원경|위성|로켓|행성|은하|아르테미스|항공/.test(title)) return "우주·항공";
  if (/AI|인공지능|딥러닝|로봇|반도체|디지털|알고리즘|IT|데이터|사이버/.test(title)) return "AI·기술";
  if (/생명|유전자|DNA|세포|뇌|의학|치료|바이러스|백신|암|혈액|약|줄기세포|면역/.test(title)) return "생명과학";
  if (/기후|환경|탄소|온난화|북극|빙하|에너지|태양광|지구|황사|미세먼지/.test(title)) return "환경·기후";
  if (/물리|화학|양자|핵|초전도|레이저|원소|분자|이산화탄소/.test(title)) return "물리·화학";
  if (/바다|해양|수산|어류|심해/.test(title)) return "해양";
  return "과학일반";
}

function keyToDate(key: string): string {
  if (key.length >= 8) return `${key.slice(0,4)}-${key.slice(4,6)}-${key.slice(6,8)}`;
  return "";
}

// ── YTN 사이언스 ──────────────────────────────────────────
async function fetchYTN(): Promise<Article[]> {
  const res = await fetch("https://science.ytn.co.kr/program/main_today.php", {
    headers: { "User-Agent": UA, "Accept-Language": "ko-KR,ko;q=0.9" },
  });
  const html = await res.text();
  const items: Article[] = [];

  const parseSectionYTN = (section: string, isPopular: boolean) => {
    const idx = html.indexOf(section);
    if (idx === -1) return;
    const chunk = html.slice(idx, idx + 8000);
    const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/g;
    let m: RegExpExecArray | null;
    while ((m = liRegex.exec(chunk)) !== null && items.length < 8) {
      const block = m[1];
      const linkMatch = block.match(/href="([^"]*view\.php\?mcd=\d+&key=(\d+)[^"]*)"/);
      if (!linkMatch) continue;
      const href = linkMatch[1];
      const key = linkMatch[2];
      const link = href.startsWith("http") ? href : "https://science.ytn.co.kr" + href;
      const date = keyToDate(key);
      const imgMatch = block.match(/src="(https?:\/\/imgscience\.ytn\.co\.kr[^"]+)"/);
      const imageUrl = imgMatch ? imgMatch[1] : null;
      const altMatch = block.match(/alt="([^"]+)"/);
      const title = altMatch ? altMatch[1].trim() : block.replace(/<[^>]+>/g, " ").trim().slice(0, 60);
      if (!title || title.length < 4 || title.includes("다시보기")) continue;
      if (items.some(a => a.link === link)) continue;
      items.push({ title, summary: "", imageUrl, link, date, source: "YTN사이언스", category: guessCategory(title), isPopular });
    }
  };

  parseSectionYTN("최신 과학 뉴스", false);
  parseSectionYTN("인기 과학 뉴스", true);
  return items;
}

// ── 사이언스타임즈 ────────────────────────────────────────
async function fetchScienceTimes(): Promise<Article[]> {
  const res = await fetch("https://www.sciencetimes.co.kr/nscvrg/list/menu/265?sersYn=Y", {
    headers: { "User-Agent": UA },
  });
  const html = await res.text();
  const items: Article[] = [];

  const positions: number[] = [];
  let pos = 0;
  while ((pos = html.indexOf('class="sub_txt"', pos)) !== -1) { positions.push(pos); pos++; }

  for (let i = 0; i < Math.min(positions.length, 5); i++) {
    const start = positions[i];
    const end = i + 1 < positions.length ? positions[i + 1] : start + 2000;
    const block = html.slice(start, end);

    const titleMatch = block.match(/<b>([\s\S]*?)<\/b>/);
    const title = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, "").trim() : "";
    if (!title) continue;

    const summaryMatch = block.match(/<span>([\s\S]*?)<\/span>/);
    let summary = "";
    if (summaryMatch) {
      const raw = summaryMatch[1].replace(/<[^>]+>/g, "").trim();
      summary = raw.length > 200 ? raw.slice(0, 200) + "…" : raw;
    }

    const linkMatch = block.match(/href="([^"]*nscvrgSn=\d+[^"]*)"/);
    const href = linkMatch ? linkMatch[1] : "";
    const link = href ? (href.startsWith("http") ? href : "https://www.sciencetimes.co.kr" + href)
      : "https://www.sciencetimes.co.kr/nscvrg/list/menu/265?sersYn=Y";

    const imgMatch = block.match(/jnrepo\/upload\/[^"']+\.(jpg|jpeg|png|gif|webp)/i);
    const imageUrl = imgMatch ? "https://www.sciencetimes.co.kr/" + imgMatch[0] : null;

    const before = html.slice(Math.max(0, start - 300), start);
    const dateMatches = before.match(/(\d{4}-\d{2}-\d{2})/g);
    const date = dateMatches ? dateMatches[dateMatches.length - 1] : "";

    items.push({ title, summary, imageUrl, link, date, source: "사이언스타임즈", category: guessCategory(title) });
  }
  return items;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    if (cache && Date.now() - cache.fetchedAt < CACHE_TTL) {
      res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate");
      return res.json(cache.data);
    }

    // 둘 다 병렬로 fetch
    const [ytnResult, stResult] = await Promise.allSettled([fetchYTN(), fetchScienceTimes()]);
    const ytn = ytnResult.status === "fulfilled" ? ytnResult.value : [];
    const st  = stResult.status  === "fulfilled" ? stResult.value  : [];

    // 교대로 섞기 (YTN - ST - YTN - ST ...)
    const all: Article[] = [];
    const maxLen = Math.max(ytn.length, st.length);
    for (let i = 0; i < maxLen; i++) {
      if (ytn[i]) all.push(ytn[i]);
      if (st[i])  all.push(st[i]);
    }

    cache = { data: all, fetchedAt: Date.now() };
    res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate");
    res.json(all);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "기사를 불러올 수 없습니다." });
  }
}
