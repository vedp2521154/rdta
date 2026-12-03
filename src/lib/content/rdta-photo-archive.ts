export const rdtaPhotoArchive = [
  { key: "sparring-match", title: "Sparring practice", category: "Competition", photo: { src: "/images/rdta/archive/01-sparring-match.webp", alt: "Two taekwondo athletes spar in protective gear on a blue mat." } },
  { key: "team-ceremony", title: "A team gathering", category: "Community", photo: { src: "/images/rdta/archive/02-team-ceremony.webp", alt: "Taekwondo students and coaches gather together on a stage." } },
  { key: "team-portrait", title: "Team portrait", category: "Community", photo: { src: "/images/rdta/archive/03-team-portrait.webp", alt: "A taekwondo team poses outdoors in matching association tracksuits." } },
  { key: "team-portrait-alt", title: "Team portrait · another moment", category: "Community", photo: { src: "/images/rdta/archive/04-team-portrait-alt.webp", alt: "A second view of a taekwondo team posing outdoors in matching tracksuits." } },
  { key: "referee-match", title: "On the competition mat", category: "Competition", photo: { src: "/images/rdta/archive/05-referee-match.webp", alt: "A referee oversees two taekwondo athletes before a match." } },
  { key: "class-training", title: "Class practice", category: "Training", photo: { src: "/images/rdta/archive/06-class-training.webp", alt: "Young taekwondo students practise together on a blue training mat." } },
  { key: "press-club-training", title: "Training at the Press Club centre", category: "Training", photo: { src: "/images/rdta/archive/07-press-club-training.webp", alt: "Children practise taekwondo punches at an indoor training centre." } },
  { key: "championship-awards", title: "Championship awards", category: "Recognition", photo: { src: "/images/rdta/archive/08-championship-awards.webp", alt: "Athletes and coaches celebrate an award at a district championship." } },
  { key: "referee-seminar", title: "Referee seminar", category: "Learning", photo: { src: "/images/rdta/archive/09-referee-seminar.webp", alt: "Taekwondo practitioners pose together at a referee seminar." } },
  { key: "medal-team", title: "Medal-winning team", category: "Recognition", photo: { src: "/images/rdta/archive/10-medal-team.webp", alt: "Taekwondo athletes display their medals after a competition." } },
  { key: "outdoor-practice", title: "Outdoor practice", category: "Training", photo: { src: "/images/rdta/archive/11-outdoor-practice.webp", alt: "Students practise taekwondo stances in an open-air training area." } },
  { key: "championship-gathering", title: "Championship gathering", category: "Community", photo: { src: "/images/rdta/archive/12-championship-gathering.webp", alt: "Taekwondo participants gather inside a competition venue." } },
  { key: "trophy-celebration", title: "A team celebrates with a trophy", category: "Recognition", photo: { src: "/images/rdta/archive/13-trophy-celebration.webp", alt: "Athletes and supporters celebrate together while holding a trophy." } },
  { key: "podium-medalists", title: "Podium finishers", category: "Recognition", photo: { src: "/images/rdta/archive/14-podium-medalists.webp", alt: "Young taekwondo medalists stand on a first, second and third-place podium." } },
  { key: "community-event", title: "Community at a training event", category: "Community", photo: { src: "/images/rdta/archive/15-community-event.webp", alt: "Students, coaches and guests gather at an indoor taekwondo event." } },
  { key: "championship-recognition", title: "Championship recognition", category: "Recognition", photo: { src: "/images/rdta/archive/16-championship-recognition.webp", alt: "Athletes and organisers gather for recognition at a district championship." } },
  { key: "class-fundamentals", title: "Learning the fundamentals", category: "Training", photo: { src: "/images/rdta/archive/17-class-fundamentals.webp", alt: "Students practise basic taekwondo stances in a class." } },
  { key: "outdoor-team-training", title: "Training together outdoors", category: "Training", photo: { src: "/images/rdta/archive/18-outdoor-team-training.webp", alt: "A large group of students practise together on an outdoor field." } },
  { key: "instructor-led-training", title: "Instructor-led practice", category: "Training", photo: { src: "/images/rdta/archive/19-instructor-led-training.webp", alt: "An instructor guides students through a taekwondo movement." } },
  { key: "association-gathering", title: "An association gathering", category: "Community", photo: { src: "/images/rdta/archive/20-association-gathering.webp", alt: "Taekwondo students and guests gather beneath the Indian flag." } },
] as const;

export type RdtaArchivePhoto = {
  key: string;
  title: string;
  category: "Competition" | "Community" | "Training" | "Recognition" | "Learning";
  photo: { src: string; alt: string };
};
