import type { ReactNode } from "react";
import { go } from "../router";

interface Props {
  title: string;
  back?: string | false;
  right?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

export function Screen({ title, back = "#/", right, footer, children }: Props) {
  return (
    <>
      <header className="header">
        <div className="header-row">
          {back !== false ? (
            <button className="icon-btn" aria-label="Back" onClick={() => go(back)}>
              ←
            </button>
          ) : null}
          <div className="header-title">{title}</div>
          {right}
        </div>
      </header>
      <main className="main">{children}</main>
      <div className="footer">{footer}</div>
    </>
  );
}
