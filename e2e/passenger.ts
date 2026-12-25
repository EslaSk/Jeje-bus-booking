/** The ready-made test passenger (see global-setup.ts). Test data only: the NIN is made up. */
export const E2E_PASSENGER = {
  email: "e2e-passenger@jeje.test",
  password: "jeje-e2e-passenger",
  name: "Ada Obi",
  phone: "+2348031234567",
  nin: "00000000001",
};

/**
 * Created by global setup: 10% off, never ends. One code per Playwright
 * project, because each passenger may use a code only once and the projects
 * share the test passenger.
 */
export const E2E_PROMO = { percent: 10, codes: ["E2EDESKTOP10", "E2EPHONE10"] } as const;

export function e2ePromoCode(projectName: string): string {
  return projectName === "phone" ? "E2EPHONE10" : "E2EDESKTOP10";
}
