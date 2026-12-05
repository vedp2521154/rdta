export type AchievementPressCoverageItem = {
  publisher: string;
  headline: string;
  href: string;
  image: string;
  imageAlt: string;
};

const coverageByAchievementSlug: Record<string, AchievementPressCoverageItem[]> = {
  "ranchi-wins-state-junior-taekwondo-lohardaga-2026": [
    {
      publisher: "Sharp Bharat",
      headline: "26वीं सब जूनियर एवं जूनियर राज्य स्तरीय ताइक्वाडो प्रतियोगिता में उपविजेता का खिताब जमशेदपुर एवं विजेता का खिताब रांची ने किया अर्जित",
      href: "https://sharpbharat.com/jamshedpur-sports/",
      image: "https://sharpbharat.com/wp-content/uploads/2026/07/WhatsApp-Image-2026-07-06-at-7.51.36-PM.jpeg",
      imageAlt: "Photo published with the Sharp Bharat state championship report.",
    },
  ],
  "ranchi-team-runner-up-24th-jharkhand-state-taekwondo-competition-2025": [
    {
      publisher: "The Avenue Mail",
      headline: "East Singhbhum wins 24th Jharkhand State Taekwondo Competition",
      href: "https://avenuemail.in/east-singhbhum-wins-24th-jharkhand-state-taekwondo-competition/",
      image: "https://avenuemail.in/wp-content/uploads/2025/01/taekwondo.jpg",
      imageAlt: "Photo published with The Avenue Mail state competition report.",
    },
  ],
  "ranchi-team-runner-up-26th-jharkhand-state-taekwondo-championship-2026": [
    {
      publisher: "Social News Search",
      headline: "25 स्वर्ण पदक के साथ रांची ताइक्वांडो टीम बनी रनरअप",
      href: "https://socialnewssearch.com/ranchi-taekwondo-team-finished-as-runners-up-with-25-gold-medals/",
      image: "https://socialnewssearch.com/wp-content/uploads/2026/08/Screenshot_20260810_200934_WhatsApp.jpg",
      imageAlt: "Photo published with the Social News Search championship report.",
    },
  ],
  "ranchi-medals-ptf-india-open-srinagar-2026": [
    {
      publisher: "Samridh Jharkhand",
      headline: "अंतरराष्ट्रीय ताईक्वांडो में चमका झारखंड; पी विशाल और ईशान सिंह ने जीता गोल्ड मेडल",
      href: "https://samridhjharkhand.com/news/jharkhand-jmdc-56099/",
      image: "https://samridhjharkhand.com/wp-content/uploads/2026/10/whatsapp-image-2026-06-04-at-19.13.49_samridh_1200x720-1024x614.jpeg",
      imageAlt: "Photo published with the Samridh Jharkhand Srinagar report.",
    },
  ],
  "sbps-overall-champion-8th-bk-birla-taekwondo-2025": [
    {
      publisher: "Dainik Bharat 24",
      headline: "सरला बिरला पब्लिक स्कूल बना ओवरऑल चैम्‍प‍ियन",
      href: "https://dainikbharat24.com/sarala-birla-public-school-became-the-overall-champion/",
      image: "https://dainikbharat24.com/wp-content/uploads/2026/11/447299f4-4892-4c85-8f43-1258deafccff.jpeg",
      imageAlt: "Photo published with the Dainik Bharat 24 championship report.",
    },
  ],
  "sarala-birla-ranchi-district-taekwondo-championship-2024": [
    {
      publisher: "Lens Eye News",
      headline: "एकदिवसीय रांची ज़िला ताइक्वांडो प्रतियोगिता संपन्न : 13 स्वर्ण के साथ सरला बिरला स्कूल बना ओवरऑल चैंपियन",
      href: "https://www.lenseyenews.com/one-day-ranchi-district-taekwondo-competition-concludes-sarala-birla-school-becomes-overall-champion-with-13-gold-medals/",
      image: "https://www.lenseyenews.com/wp-content/uploads/2024/05/IMG-20240512-WA04951-1210x642.jpg",
      imageAlt: "Photo published with the Lens Eye News district championship report.",
    },
  ],
};

export function getAchievementPressCoverage(slug: string): AchievementPressCoverageItem[] {
  return coverageByAchievementSlug[slug] ?? [];
}
