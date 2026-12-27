"use client";

import { createContext, useContext } from "react";
import { priceDisplay } from "./store-format";

export const CurrencyContext = createContext("IRT");

export function StoreCurrency({ currency, children }) {
  return <CurrencyContext value={currency}>{children}</CurrencyContext>;
}

export function Price({ rial }) {
  return priceDisplay(rial, useContext(CurrencyContext));
}
