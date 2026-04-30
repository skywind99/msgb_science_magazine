import { useEffect, useState } from "react";
import Head from "next/head";
import type { Article } from "./api/news";

const CATS = ["전체", "우주·항공", "AI·기술", "생명과학", "환경·기후", "물리·화학", "과학일반"];
const SOURCE_COLOR: Record<string, string> = {
  "YTN사이언스": "#c00",
  "사이언스타임즈": "#2563eb",
};
const SOURCE_LABEL: Record<string, string> = {
  "YTN사이언스": "YTN 사이언스",
  "사이언스타임즈": "사이언스타임즈",
};

const CAT_EMOJI: Record<string, string> = {
  "우주·항공": "🚀", "AI·기술": "🤖", "생명과학": "🧬",
  "환경·기후": "🌍", "물리·화학": "⚛️", "해양": "🌊", "과학일반": "🔬",
};

function formatDate(d: string) { return d ? d.replace(/-/g, ".") : ""; }

export default function Home() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [cat, setCat] = useState("전체");
  const today = new Date().toLocaleDateString("ko-KR", { year:"numeric", month:"long", day:"numeric", weekday:"long" });

  useEffect(() => {
    fetch("/api/news").then(r => r.json())
      .then((d: Article[]) => { setArticles(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const filtered = cat === "전체" ? articles : articles.filter(a => a.category === cat);
  const featured = filtered[0] ?? null;
  const grid3 = filtered.slice(1, 4);
  const bottomMain = filtered[4] ?? null;
  const sidebar = filtered.slice(5, 10);
  const tickerItems = articles.slice(0, 10);

  return (
    <>
      <Head>
        <title>과학NOW — YTN 사이언스</title>
        <meta name="description" content="YTN 사이언스 최신 과학 뉴스 큐레이션" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <header className="mag-header">
        <div style={{display:"flex", alignItems:"baseline", gap:16}}>
          <div className="mag-logo">과<span>학</span>NOW</div>
          <div className="mag-tagline">YTN 사이언스 · 사이언스타임즈</div>
        </div>
        <div className="mag-date">{today}</div>
      </header>

      {tickerItems.length > 0 && (
        <div className="mag-ticker">
          <div className="ticker-track">
            {[...tickerItems, ...tickerItems].map((a, i) => (
              <span key={i}>
                <a href={a.link} target="_blank" rel="noopener noreferrer" className="ticker-item">
                  {a.isPopular && <span style={{color:"#c00", marginRight:4}}>🔥</span>}
                  {a.title}
                </a>
                <span className="ticker-sep"> | </span>
              </span>
            ))}
          </div>
        </div>
      )}

      <nav className="cat-bar">
        {CATS.map(c => (
          <button key={c} className={`cat-btn ${cat === c ? "active" : ""}`} onClick={() => setCat(c)}>
            {CAT_EMOJI[c] ?? ""} {c}
          </button>
        ))}
      </nav>

      <main className="mag-body">
        {loading ? <SkeletonLayout /> : filtered.length === 0 ? (
          <div className="empty-state">
            <p style={{fontSize:48, marginBottom:16}}>🔬</p>
            <p style={{fontSize:18, marginBottom:8}}>기사를 불러오는 중입니다</p>
            <p style={{fontSize:14}}>잠시 후 새로고침해주세요</p>
          </div>
        ) : (<>
          {featured && (
            <div className="featured">
              <div className="featured-img">
                {featured.imageUrl
                  ? <img src={featured.imageUrl} alt={featured.title}
                      onError={e => { (e.target as HTMLImageElement).parentElement!.innerHTML = `<div class="featured-img-placeholder">${CAT_EMOJI[featured.category] ?? "🔬"}</div>`; }} />
                  : <div className="featured-img-placeholder">{CAT_EMOJI[featured.category] ?? "🔬"}</div>
                }
                <div className="featured-source-badge" style={{background: SOURCE_COLOR[featured.source] ?? "#333", color:"#fff"}}>{SOURCE_LABEL[featured.source]}</div>
                {featured.isPopular && (
                  <div className="featured-source-badge" style={{background:"#f0c040", color:"#000", top:44}}>🔥 인기</div>
                )}
              </div>
              <div className="featured-body">
                <div className="featured-kicker">{featured.category} · 주목 기사</div>
                <div className="featured-title">
                  <a href={featured.link} target="_blank" rel="noopener noreferrer">{featured.title}</a>
                </div>
                <div className="featured-meta">
                  <span className="source">YTN 사이언스</span>
                  <span>{formatDate(featured.date)}</span>
                </div>
              </div>
            </div>
          )}

          {grid3.length > 0 && (
            <div className="grid3">
              {grid3.map((a, i) => (
                <div key={i} className="grid-card">
                  <div className="grid-card-img">
                    {a.imageUrl
                      ? <img src={a.imageUrl} alt={a.title}
                          onError={e => { (e.target as HTMLImageElement).parentElement!.innerHTML = `<div class="grid-card-img-placeholder">${CAT_EMOJI[a.category] ?? "🔬"}</div>`; }} />
                      : <div className="grid-card-img-placeholder">{CAT_EMOJI[a.category] ?? "🔬"}</div>
                    }
                  </div>
                  <div className="grid-card-body">
                    <div className="grid-card-cat">{a.isPopular && "🔥 "}{a.category}</div>
                    <div className="grid-card-title">
                      <a href={a.link} target="_blank" rel="noopener noreferrer">{a.title}</a>
                    </div>
                    <div className="grid-card-meta">
                      <span className="src" style={{color: SOURCE_COLOR[a.source]}}>{SOURCE_LABEL[a.source]}</span>
                      <span>{formatDate(a.date)}</span>
                    </div>
                  </div>
                </div>
              ))}
              {Array(Math.max(0, 3 - grid3.length)).fill(0).map((_, i) => (
                <div key={`e-${i}`} className="grid-card" style={{background:"#f5f3ee"}} />
              ))}
            </div>
          )}

          {(bottomMain || sidebar.length > 0) && (
            <div className="bottom-row">
              <div className="bottom-main">
                {bottomMain && (
                  <div className="bottom-main-inner">
                    {bottomMain.imageUrl && (
                      <div style={{marginBottom:16, overflow:"hidden", maxHeight:200}}>
                        <img src={bottomMain.imageUrl} alt={bottomMain.title}
                          style={{width:"100%", height:200, objectFit:"cover"}}
                          onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                      </div>
                    )}
                    <div className="grid-card-cat">{bottomMain.category}</div>
                    <div className="bottom-main-title">
                      <a href={bottomMain.link} target="_blank" rel="noopener noreferrer">{bottomMain.title}</a>
                    </div>
                    <div className="bottom-main-meta">
                      <span>YTN 사이언스</span> · {formatDate(bottomMain.date)}
                    </div>
                  </div>
                )}
              </div>
              <div className="bottom-sidebar">
                <div className="sidebar-label">📌 더 보기</div>
                <ul className="sidebar-list">
                  {sidebar.map((a, i) => (
                    <li key={i}>
                      <a href={a.link} target="_blank" rel="noopener noreferrer">
                        <div className="si-source" style={{color: SOURCE_COLOR[a.source] ?? "#f0c040"}}>
                          {a.isPopular ? "🔥 인기" : "최신"} · {SOURCE_LABEL[a.source]}
                        </div>
                        <div className="si-title">{a.title}</div>
                        <div className="si-date">{formatDate(a.date)}</div>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </>)}
      </main>

      <footer style={{background:"#111", color:"#555", textAlign:"center", padding:"20px", fontSize:12}}>
        과학NOW · YTN 사이언스 · 사이언스타임즈 큐레이션 · 1시간마다 업데이트
      </footer>
    </>
  );
}

function SkeletonLayout() {
  return (
    <>
      <div className="featured" style={{background:"#e8e6e0"}}>
        <div className="featured-img"><div className="skeleton" style={{width:"100%", height:"100%"}} /></div>
        <div className="featured-body">
          <div className="skeleton" style={{height:12, width:80, marginBottom:16}} />
          <div className="skeleton" style={{height:26, marginBottom:8}} />
          <div className="skeleton" style={{height:26, width:"75%", marginBottom:24}} />
          <div className="skeleton" style={{height:12, width:120}} />
        </div>
      </div>
      <div className="grid3">
        {[0,1,2].map(i => (
          <div key={i} className="grid-card">
            <div className="grid-card-img"><div className="skeleton" style={{width:"100%", height:"100%"}} /></div>
            <div className="grid-card-body">
              <div className="skeleton" style={{height:10, width:60, marginBottom:10}} />
              <div className="skeleton" style={{height:18, marginBottom:6}} />
              <div className="skeleton" style={{height:18, width:"70%"}} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
