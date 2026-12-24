/** The ready-made test passenger (see global-setup.ts). Test data only: the NIN is made up. */
export const E2E_PASSENGER = {
  email: "e2e-passenger@jeje.test",
  password: "jeje-e2e-passenger",
  name: "Ada Obi",
  phone: "+2348031234567",
  nin: "00000000001",
};

/** Created by global setup: 10% off, never ends. */
export const E2E_PROMO = { code: "E2ETEST10", percent: 10 } as const;
