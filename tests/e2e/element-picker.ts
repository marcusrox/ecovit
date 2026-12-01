import type { Page, Locator } from "@playwright/test";

export async function selectElement(
  page: Page,
  value: Parameters<Locator["selectOption"]>[0],
) {
  await page
    .getByRole("button", { name: "Selecionar elemento", exact: true })
    .click();
  await page
    .getByRole("listbox", { name: "Elementos do pavimento" })
    .selectOption(value);
}
