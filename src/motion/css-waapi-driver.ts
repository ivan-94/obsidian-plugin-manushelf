import type { ResolvedMotionMode } from "./motion-policy";

export interface OpenBookMotionInput {
  sourceElement: HTMLElement;
}

export type MotionResult = "completed" | "cancelled";

export interface AnimationDriver {
  openBook(input: OpenBookMotionInput): Promise<MotionResult>;
  cancel(reason?: string): void;
  dispose(): void;
}

export class CssWaapiDriver implements AnimationDriver {
  private overlay?: HTMLElement;
  private animations: Animation[] = [];
  private activeToken?: symbol;
  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") this.cancel("escape");
  };

  constructor(
    private readonly container: HTMLElement,
    private readonly mode: ResolvedMotionMode,
  ) {}

  async openBook({ sourceElement }: OpenBookMotionInput): Promise<MotionResult> {
    this.cancel("replaced");
    const visual = sourceElement.querySelector<HTMLElement>(".tactile-book-visual");
    if (!visual) return "completed";

    const token = Symbol("open-book-motion");
    this.activeToken = token;
    const sourceRect = visual.getBoundingClientRect();
    const containerRect = this.container.getBoundingClientRect();
    const overlay = document.createElement("div");
    overlay.className = "tactile-book-overlay";
    overlay.style.left = `${sourceRect.left - containerRect.left}px`;
    overlay.style.top = `${sourceRect.top - containerRect.top}px`;
    overlay.style.width = `${sourceRect.width}px`;
    overlay.style.height = `${sourceRect.height}px`;
    overlay.append(visual.cloneNode(true));
    this.container.append(overlay);
    this.container.classList.add("is-opening-book");
    this.overlay = overlay;
    window.addEventListener("keydown", this.onKeyDown);

    const targetWidth = Math.min(300, containerRect.width * 0.46);
    const scale = targetWidth / Math.max(1, sourceRect.width);
    const translateX = containerRect.width / 2 - (sourceRect.left - containerRect.left + sourceRect.width / 2);
    const translateY = containerRect.height / 2 - (sourceRect.top - containerRect.top + sourceRect.height / 2);

    if (this.mode === "reduced") {
      const fade = overlay.animate([{ opacity: 0.75 }, { opacity: 1 }], {
        duration: 80,
        easing: "ease-out",
        fill: "forwards",
      });
      this.animations = [fade];
    } else {
      const move = overlay.animate(
        [
          { transform: "translate3d(0, 0, 0) scale(1)" },
          {
            transform: `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale})`,
          },
        ],
        { duration: 260, easing: "cubic-bezier(.2,.78,.2,1)", fill: "forwards" },
      );
      const front = overlay.querySelector<HTMLElement>(".tactile-book-front");
      const opening = front?.animate(
        [{ transform: "rotateY(0deg)" }, { transform: "rotateY(-105deg)" }],
        {
          duration: 220,
          delay: 150,
          easing: "cubic-bezier(.3,.7,.2,1)",
          fill: "forwards",
        },
      );
      this.animations = opening ? [move, opening] : [move];
    }

    try {
      await Promise.all(this.animations.map((animation) => animation.finished));
    } catch {
      return "cancelled";
    }

    return this.activeToken === token ? "completed" : "cancelled";
  }

  cancel(_reason = "cancelled"): void {
    this.activeToken = undefined;
    this.animations.forEach((animation) => animation.cancel());
    this.animations = [];
    this.overlay?.remove();
    this.overlay = undefined;
    this.container.classList.remove("is-opening-book");
    window.removeEventListener("keydown", this.onKeyDown);
  }

  dispose(): void {
    this.cancel("disposed");
  }
}
