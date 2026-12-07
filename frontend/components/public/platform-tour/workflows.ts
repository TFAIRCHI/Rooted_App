export type Device = "laptop" | "phone" | "monitor" | "detail";

export type Step = {
  label: string;
  image: string;
  width: number;
  height: number;
  compact?: { width: number; height: number };
  device: Device;
  alt: string;
  explanation: string;
};

type Perspective = {
  id: string;
  label: string;
  heading: string;
  description: string;
  steps: Step[];
};

export const perspectives: Perspective[] = [
  {
    id: "leadership",
    label: "Church Leadership",
    heading: "Give your ministry leaders a place to start.",
    description: "Use People & Groups to organize the people you disciple and see who is leading each group.",
    steps: [
      { label: "Browse groups", image: "leadership-groups", width: 1200, height: 835, compact: { width: 358, height: 238 }, device: "laptop", alt: "People & Groups workspace showing the Young Adults group and its assigned leader.", explanation: "The Groups & ministries view brings your ministry groups together. Open a group to see who belongs and who leads." },
      { label: "See members and leaders", image: "leadership-members", width: 1200, height: 835, compact: { width: 358, height: 653 }, device: "laptop", alt: "Young Adults group in the Members & leaders section, with a group leader listed.", explanation: "An administrator can add someone from the directory and assign them as a leader with access scoped to that group." },
    ],
  },
  {
    id: "member",
    label: "Member Experience",
    heading: "Give people a way back into the Word.",
    description: "A study from their own church gives members somewhere familiar to read Scripture and reflect during the week.",
    steps: [
      { label: "Find the latest study", image: "member-library", width: 390, height: 700, device: "phone", alt: "The church’s latest study, The welcome of the Father, with a Begin this study link.", explanation: "The church’s reading space features its latest published study. Members can open it from the same place each week." },
      { label: "Open the study", image: "member-study", width: 390, height: 700, device: "phone", alt: "The published study reader on a phone, open to the passage from Luke 15.", explanation: "The church’s study puts the passage and its reflection in one place. This example opens to Jesus’ parable in Luke 15." },
      { label: "Read the reflection", image: "member-reflect", width: 390, height: 700, device: "phone", alt: "The study’s reflection on the father welcoming his returning son.", explanation: "The church’s reflection invites readers to consider where they’ve seen the Father’s welcome in their own lives." },
    ],
  },
  {
    id: "cowriter",
    label: "AI Study Co-Writer",
    heading: "Your pastor’s message. A helpful head start.",
    description: "Give the Co-Writer your passage, teaching notes, and audience. Your team decides what belongs in the study.",
    steps: [
      { label: "Share the teaching", image: "cowriter-notes", width: 900, height: 860, compact: { width: 366, height: 736 }, device: "detail", alt: "Study Co-Writer conversation with notes on John 6:68 and a description of the audience.", explanation: "The contributor shares the passage, the takeaway from the teaching, and how to write for adults with varied Bible knowledge." },
      { label: "Review the direction", image: "cowriter-review", width: 900, height: 860, compact: { width: 366, height: 736 }, device: "detail", alt: "The Co-Writer’s proposed plan, reviewed-source checkbox, and Confirm plan & create draft button.", explanation: "The contributor checks the proposed direction and confirms permission to use the notes before creating the first draft." },
      { label: "Find the saved draft", image: "cowriter-draft", width: 900, height: 860, compact: { width: 366, height: 736 }, device: "detail", alt: "The actual Co-Writer dialog showing a saved draft and the next day awaiting direction.", explanation: "The first study is saved as a private draft that your team can open and edit. The next study waits for separate confirmation." },
    ],
  },
  {
    id: "publishing",
    label: "Ministry Automation",
    heading: "Set the date for your congregation’s next study.",
    description: "Plan studies around your teaching calendar and schedule approved studies to appear in your church’s reading space.",
    steps: [
      { label: "Open the calendar", image: "publishing-calendar", width: 1200, height: 735, compact: { width: 358, height: 397 }, device: "monitor", alt: "Calendar & Publishing with an approved study selected and Manage delivery available.", explanation: "Pick a study on the calendar to see its status, date, and time. Manage delivery opens the publication stage for that study." },
      { label: "Schedule an approved study", image: "publishing-approved", width: 606, height: 477, compact: { width: 358, height: 576 }, device: "detail", alt: "The approval and publishing panel with a Schedule button for April 10 at 8 a.m.", explanation: "Once the revision has final approval, a team member with publishing permission can schedule it for its planned date and time." },
      { label: "Check scheduled delivery", image: "publishing-scheduled", width: 606, height: 429, compact: { width: 358, height: 522 }, device: "detail", alt: "The publication panel confirming the study is scheduled for April 10 at 8 a.m. Eastern time.", explanation: "The publishing panel confirms the schedule. This is the same study visitors open in the Member Experience." },
    ],
  },
];

export function screenUrl(step: Step, compact = false) {
  return `/product-showcase/${step.image}${compact ? "-compact" : ""}.webp`;
}
