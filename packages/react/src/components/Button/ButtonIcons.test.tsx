import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "./Button";

const Icon = () => <svg width="16" height="16" />;

describe("Button icon slots", () => {
  it("marks a leading icon", () => {
    render(<Button iconStart={<Icon />}>Search</Button>);
    const button = screen.getByRole("button");
    expect(button).toHaveAttribute("data-icon-start", "true");
    expect(button).not.toHaveAttribute("data-icon-end");
  });

  it("marks a trailing icon", () => {
    render(<Button iconEnd={<Icon />}>Next</Button>);
    const button = screen.getByRole("button");
    expect(button).toHaveAttribute("data-icon-end", "true");
    expect(button).not.toHaveAttribute("data-icon-start");
  });

  it("treats an icon with no label as icon-only", () => {
    render(<Button aria-label="Copy" iconEnd={<Icon />} />);
    const button = screen.getByRole("button", { name: "Copy" });
    expect(button).toHaveAttribute("data-icon-start", "true");
    expect(button).toHaveAttribute("data-icon-end", "true");
  });

  it("moves a lone svg child into the icon slot", () => {
    render(
      <Button aria-label="Close">
        <svg width="16" height="16" />
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Close" });
    expect(button).toHaveAttribute("data-icon-start", "true");
    expect(button).toHaveAttribute("data-icon-end", "true");
    expect(button.querySelector("[class*='label']")).toBeNull();
  });

  it("never hides a component child that renders text", () => {
    const Trans = ({ children }: { children: string }) => <>{children}</>;
    render(
      <Button>
        <Trans>Save</Trans>
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).not.toHaveAttribute("data-icon-start");
    expect(button.querySelector("[aria-hidden='true']")).toBeNull();
  });

  it("leaves text-only buttons alone", () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole("button");
    expect(button).not.toHaveAttribute("data-icon-start");
    expect(button).not.toHaveAttribute("data-icon-end");
  });

  it("moves an svg child beside text into the leading slot", () => {
    render(
      <Button>
        <svg width="16" height="16" />
        Docs menu
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Docs menu" });
    expect(button).toHaveAttribute("data-icon-start", "true");
    expect(button).not.toHaveAttribute("data-icon-end");
    expect(button.querySelector("[class*='icon'] > svg")).not.toBeNull();
    expect(button.querySelector("[class*='label'] svg")).toBeNull();
  });

  it("moves a trailing svg child into the trailing slot", () => {
    render(
      <Button>
        Next
        <svg width="16" height="16" />
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Next" });
    expect(button).toHaveAttribute("data-icon-end", "true");
    expect(button).not.toHaveAttribute("data-icon-start");
  });

  it("marks an icon component at the label's edge after render", () => {
    render(
      <Button>
        <Icon />
        Docs menu
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Docs menu" });
    const label = button.querySelector("[class*='label']");
    expect(label).toHaveAttribute("data-edge-start");
    expect(label).not.toHaveAttribute("data-edge-end");
  });

  it("doesn't mark a component child that renders text", () => {
    const Trans = ({ children }: { children: string }) => <>{children}</>;
    render(
      <Button>
        <Trans>Save</Trans>
      </Button>,
    );
    const label = screen.getByRole("button").querySelector("[class*='label']");
    expect(label).not.toHaveAttribute("data-edge-start");
    expect(label).not.toHaveAttribute("data-edge-end");
  });
});
