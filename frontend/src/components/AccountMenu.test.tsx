import { fireEvent, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { routeFetch } from "@/test/fetch-mock";
import { render } from "@/test/render";
import { AccountMenu } from "./AccountMenu";

const signedInAs = (role: string) =>
  routeFetch({ "GET /api/auth/me": () => Response.json({ id: "u1", tenant_id: "t1", email: "a@example.com", role }) });

test("an admin finds Users, About and Log out in the menu, and Escape closes it", async () => {
  signedInAs("admin");
  render(<AccountMenu />);
  fireEvent.click(await screen.findByRole("button", { name: /admin/i }));

  expect(await screen.findByRole("link", { name: "Users" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "About HelpHub" })).toHaveAttribute("href", "/home");
  expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();

  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("button", { name: "Log out" })).not.toBeInTheDocument();
});

test("a viewer gets no Users link", async () => {
  signedInAs("viewer");
  render(<AccountMenu />);
  fireEvent.click(await screen.findByRole("button", { name: /viewer/i }));
  expect(screen.queryByRole("link", { name: "Users" })).not.toBeInTheDocument();
});
