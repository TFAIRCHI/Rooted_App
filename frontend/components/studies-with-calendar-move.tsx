"use client";

import type { ComponentProps } from "react";
import { Studies } from "./studies";


export function StudiesWithCalendarMove(props: ComponentProps<typeof Studies>) {
  return <Studies {...props} />;
}
