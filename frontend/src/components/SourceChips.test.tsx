import { fireEvent, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { routeFetch } from "@/test/fetch-mock";
import { render } from "@/test/render";
import { SourceChips } from "./SourceChips";

const source = { index: 1, chunk_id: "c1", document_id: "d1", document_title: "Guide", chunk_index: 0, score: 0.9 };
const PATH = "GET /api/documents/d1/chunks/c1";
const open = () => fireEvent.click(screen.getByRole("button", { name: "[1] Guide" }));

test("opening a source shows the cited passage", async () => {
  routeFetch({ [PATH]: () => Response.json({ content: "Reset it in Settings." }) });
  render(<SourceChips sources={[source]} />);
  open();
  expect(await screen.findByText("Reset it in Settings.")).toBeInTheDocument();
});

test("a deleted document's passage is reported as unavailable", async () => {
  routeFetch({ [PATH]: () => Response.json({ detail: "Passage not found" }, { status: 404 }) });
  render(<SourceChips sources={[source]} />);
  open();
  expect(await screen.findByText(/no longer available/)).toBeInTheDocument();
});
