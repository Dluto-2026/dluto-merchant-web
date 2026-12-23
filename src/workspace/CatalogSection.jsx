import React from "react";
import { Icon } from "../ui";

export { Resource as CatalogRead } from "./shared";

export function CatalogEmpty({ title, children, icon = "image" }) {
  return <div className="portal-empty">
    <span><Icon name={icon} size={23} /></span>
    <h3>{title}</h3>
    <p>{children}</p>
  </div>;
}
