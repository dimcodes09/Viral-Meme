import type { Metadata } from "next";

export const metadata: Metadata = { title: "Image credits" };

export default function Credits() {
  return (
    <main className="credits">
      <h1>Image credits</h1>
      <ul>
        <li>
          George Washington, portrait by Gilbert Stuart (Clark Art Institute). Public domain, via{" "}
          <a href="https://commons.wikimedia.org/wiki/File:Gilbert_Stuart_Williamstown_Portrait_of_George_Washington.jpg">
            Wikimedia Commons
          </a>
          . Cropped and tinted.
        </li>
        <li>
          Thunchaththu Ezhuthachan, &ldquo;Thunchatu ezhuthachan.jpg&rdquo; by Thunchangramam, licensed{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>, via{" "}
          <a href="https://commons.wikimedia.org/wiki/File:Thunchatu_ezhuthachan.jpg">Wikimedia Commons</a>.
          Cropped.
        </li>
      </ul>
      <p>
        This is a fan-made page for an internet joke. It means no disrespect to either figure. The count is
        the internet&apos;s, not an official result.
      </p>
      <p>
        <a href="/">← back to the battle</a>
      </p>
    </main>
  );
}
