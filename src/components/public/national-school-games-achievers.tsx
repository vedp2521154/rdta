import Image from "next/image";

const medalists = [
  {
    name: "Sanket Khadia",
    medal: "Silver medal",
    medalClass: "silver",
    category: "U-19 Boys",
    image: "/images/rdta/achievements/2026-national-school-games/sanket-khadia-silver.webp",
    imageHeight: 1565,
    imageAlt: "Sanket Khadia with his silver medal and trophy at the 70th National School Games.",
  },
  {
    name: "Shreya Nandi",
    medal: "Bronze medal",
    medalClass: "bronze",
    category: "U-19 Girls",
    image: "/images/rdta/achievements/2026-national-school-games/shreya-nandi-bronze.webp",
    imageHeight: 1717,
    imageAlt: "Shreya Nandi holding her trophy after winning bronze at the 70th National School Games.",
  },
] as const;

function MedalIcon({ finish }: { finish: "silver" | "bronze" }) {
  const ribbonId = `nsg-ribbon-${finish}`;
  const coinId = `nsg-coin-${finish}`;
  const bevelId = `nsg-bevel-${finish}`;
  const colors = finish === "silver"
    ? { edge: "#78848d", bright: "#f8fbfd", mid: "#d0d8de", shade: "#98a4ac", emblem: "#75818a" }
    : { edge: "#875333", bright: "#f9d2ae", mid: "#c88353", shade: "#925936", emblem: "#81502f" };

  return (
    <svg aria-hidden="true" className="national-games-medal-icon" focusable="false" viewBox="0 0 32 40">
      <defs>
        <linearGradient id={ribbonId} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#80bbd7" />
          <stop offset="0.52" stopColor="#28698e" />
          <stop offset="1" stopColor="#173a59" />
        </linearGradient>
        <radialGradient cx="32%" cy="23%" id={coinId} r="82%">
          <stop offset="0" stopColor={colors.bright} />
          <stop offset="0.56" stopColor={colors.mid} />
          <stop offset="1" stopColor={colors.shade} />
        </radialGradient>
        <linearGradient id={bevelId} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="0.48" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="1" stopColor={colors.edge} stopOpacity="0.8" />
        </linearGradient>
      </defs>
      <path d="M7 1.5h8.3l1.3 12.2-4.4 5.1-5-5.1z" fill={`url(#${ribbonId})`} />
      <path d="M16.7 1.5H25l-.2 12.2-5 5.1-4.4-5.1z" fill={`url(#${ribbonId})`} opacity="0.82" />
      <circle cx="16" cy="23" r="12.1" fill={`url(#${coinId})`} stroke={colors.edge} strokeWidth="1.25" />
      <circle cx="16" cy="23" r="9.8" fill={`url(#${bevelId})`} stroke="#fff" strokeOpacity="0.7" strokeWidth="0.8" />
      <circle cx="16" cy="23" r="7.7" fill="none" stroke={colors.edge} strokeOpacity="0.38" strokeWidth="0.7" />
      <path d="m16 17.4 1.65 3.35 3.7.54-2.68 2.61.63 3.68L16 25.84l-3.3 1.74.63-3.68-2.68-2.61 3.7-.54L16 17.4Z" fill={colors.emblem} stroke="#fff" strokeOpacity="0.52" strokeWidth="0.55" />
      <path d="M9.2 19.3a7.6 7.6 0 0 1 4.2-4" fill="none" stroke="#fff" strokeLinecap="round" strokeOpacity="0.78" strokeWidth="1.15" />
    </svg>
  );
}

export function NationalSchoolGamesAchievers() {
  return (
    <section aria-labelledby="national-school-games-achievers-title" className="national-games-feature">
      <div className="national-games-feature__intro">
        <div>
          <p className="eyebrow">RDTA news <span aria-hidden="true">/</span> National podium</p>
          <h2 id="national-school-games-achievers-title">Ranchi celebrates two national medalists.</h2>
          <p>Taekwondo athletes Sanket Khadia and Shreya Nandi represented the district at the 70th National School Games, bringing home silver and bronze.</p>
        </div>
        <div className="national-games-feature__event" aria-label="Event details">
          <span>70th National School Games</span>
          <strong>26–30 Nov 2026</strong>
          <span>U-19 Taekwondo · Ranchi</span>
        </div>
      </div>

      <div className="national-games-feature__medalists">
        {medalists.map((athlete) => (
          <article className={`national-games-medalist national-games-medalist--${athlete.medalClass}`} key={athlete.name}>
            <figure className="national-games-medalist__portrait">
              <Image alt={athlete.imageAlt} height={athlete.imageHeight} sizes="(max-width: 760px) 100vw, 24vw" src={athlete.image} width={1400} />
            </figure>
            <div className="national-games-medalist__copy">
              <p className="national-games-medalist__medal"><MedalIcon finish={athlete.medalClass} />{athlete.medal}</p>
              <h3>{athlete.name}</h3>
              <p className="national-games-medalist__category">Taekwondo · {athlete.category}</p>
              <p className="national-games-medalist__event">70th National School Games 2026–27 <span>Ranchi, Jharkhand</span></p>
            </div>
          </article>
        ))}
      </div>

      <article className="national-games-feature__news" aria-label="Event coverage and details">
        <div>
          <p className="eyebrow">Event report</p>
          <h3>Five days of U-19 competition in Ranchi</h3>
          <p>The SGFI tournament brought boys’ and girls’ teams to Ranchi from 26 to 30 November. Yuva Kanti’s report covered the opening-day results, including Shreya Nandi’s bronze medal.</p>
        </div>
        <div className="national-games-feature__links">
          <a href="https://yuvakanti.com/national-school-games-2026-jharkhand-taekwondo-gold-bronze/" rel="noopener noreferrer" target="_blank">Read Yuva Kanti’s event report <span aria-hidden="true">↗</span></a>
          <a href="https://fs.sgfi.org.in/FILES/SERVER16_FILES/NATIONALDOCS/4D198349-9792-429E-82FF-E8A0401514C3.PDF" rel="noopener noreferrer" target="_blank">View the SGFI event circular <span aria-hidden="true">↗</span></a>
        </div>
      </article>
    </section>
  );
}
