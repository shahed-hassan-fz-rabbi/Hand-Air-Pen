import { createBoardDocument, type BoardDocument, type TextObject } from "@/lib/board-document";

const note = (text: string, x: number, y: number, bg: string): TextObject => ({
  type: "text",
  text,
  position: [x, y],
  color: "#FF173C45",
  font_family: "Manrope",
  font_size: 18,
  background_color: bg,
  text_width: 232,
  padding: 18,
});

export function createTemplateDocument(template: string | null): BoardDocument {
  const key = template ?? "blank";
  if (key === "blank") return createBoardDocument();
  if (key === "lesson") {
    const document = createBoardDocument("Lesson notes");
    document.items = [
      note("Today’s question", -330, -150, "#FFFFE6A6"),
      note("Show what you noticed.", 30, -30, "#FFDDF1EE"),
      note("What should we explore next?", 300, 140, "#FFECE7F8"),
      {
        type: "stroke", points: [[-90, -56], [0, -28]], color: "#FF269C93",
        width: 3, opacity: 1, smoothing: 0, position: [0, 0],
      },
    ];
    return document;
  }
  if (key === "planning") {
    const document = createBoardDocument("Weekly planning");
    document.items = [
      note("This week", -360, -120, "#FFDDF1EE"),
      note("In progress", -70, -120, "#FFFFE6A6"),
      note("Done", 220, -120, "#FFECE7F8"),
    ];
    return document;
  }
  const document = createBoardDocument("Idea workshop");
  document.items = [
    note("What are we trying to change?", -350, -140, "#FFFFE6A6"),
    note("A small idea worth testing", -60, -30, "#FFDDF1EE"),
    note("What might get in the way?", 240, 120, "#FFECE7F8"),
  ];
  return document;
}
