import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockGateway } from "@/lib/payments/mock-gateway";
import type { PaymentGateway } from "@/lib/payments/types";
import { Checkout } from "./checkout";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));

const completePayment = vi.fn();
vi.mock("@/app/book/actions", () => ({ completePayment: (...a: unknown[]) => completePayment(...a) }));

const account = { bankName: "Jeje Demo Bank", accountNumber: "9912345678", accountName: "Jeje Bookings / JJ-4KQ9TX", demo: true };

function renderCheckout(gateway: PaymentGateway = createMockGateway({ wait: () => Promise.resolve() })) {
  return render(
    <Checkout
      reference="JJ-4KQ9TX"
      amountNgn={39_000}
      email="ada@example.com"
      tripId="0b7d4c35-9a52-4f8e-8d4b-7c106f1c2a9e"
      seats={[
        { seatNumber: "4A", ticketNumber: "TKT-AAAAA2" },
        { seatNumber: "4B", ticketNumber: "TKT-BBBBB2" },
      ]}
      transferAccount={account}
      gateway={gateway}
      successDelayMs={0}
    />,
  );
}

async function fillCard(user: ReturnType<typeof userEvent.setup>, number: string) {
  await user.type(screen.getByLabelText("Card number"), number);
  await user.type(screen.getByLabelText("Expiry (MM/YY)"), "1239");
  await user.type(screen.getByLabelText("CVV"), "123");
}

beforeEach(() => {
  push.mockReset();
  completePayment.mockReset();
});

describe("Checkout", () => {
  it("formats the card number in groups of four and the expiry as MM/YY", async () => {
    const user = userEvent.setup();
    renderCheckout();
    await user.type(screen.getByLabelText("Card number"), "4111111111111111");
    await user.type(screen.getByLabelText("Expiry (MM/YY)"), "0829");
    expect(screen.getByLabelText("Card number")).toHaveValue("4111 1111 1111 1111");
    expect(screen.getByLabelText("Expiry (MM/YY)")).toHaveValue("08/29");
  });

  it("validates live and does not pay with incomplete details", async () => {
    const user = userEvent.setup();
    renderCheckout();
    await user.type(screen.getByLabelText("Card number"), "4111");
    await user.tab();
    expect(screen.getByText("Card number must be 16 digits.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Pay ₦39,000" }));
    expect(screen.getByText("Enter the expiry date.")).toBeInTheDocument();
    expect(completePayment).not.toHaveBeenCalled();
  });

  it("sends only the payment result to the server, never the card", async () => {
    completePayment.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    renderCheckout();
    await fillCard(user, "4111111111111111");
    await user.click(screen.getByRole("button", { name: "Pay ₦39,000" }));

    expect(await screen.findByTestId("payment-success")).toHaveTextContent("JJ-4KQ9TX");
    expect(completePayment).toHaveBeenCalledTimes(1);
    const [reference, result] = completePayment.mock.calls[0];
    expect(reference).toBe("JJ-4KQ9TX");
    expect(result).toMatchObject({ status: "success", method: "card", amountNgn: 39_000 });
    const sent = JSON.stringify(completePayment.mock.calls[0]);
    expect(sent).not.toMatch(/4111|12\/39|"123"/);
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/bookings/JJ-4KQ9TX"));
  });

  it("shows the decline, keeps seats held, and lets you retry", async () => {
    const user = userEvent.setup();
    renderCheckout();
    await fillCard(user, "4000000000000002");
    await user.click(screen.getByRole("button", { name: "Pay ₦39,000" }));

    const error = await screen.findByTestId("payment-error");
    expect(error).toHaveTextContent("declined");
    expect(error).toHaveTextContent("Your seats are still held");
    expect(completePayment).not.toHaveBeenCalled(); // a failed payment never reaches the server
    expect(screen.getByLabelText("CVV")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Pay ₦39,000" })).toBeEnabled();
  });

  it("declines unknown cards with the test-card hint", async () => {
    const user = userEvent.setup();
    renderCheckout();
    await fillCard(user, "5555555555554444");
    await user.click(screen.getByRole("button", { name: "Pay ₦39,000" }));
    expect(await screen.findByTestId("payment-error")).toHaveTextContent("Card declined. Try a test card.");
  });

  it("disables paying while the bank is processing", async () => {
    let finish!: () => void;
    const slow = createMockGateway({ wait: () => new Promise<void>((r) => (finish = r)) });
    completePayment.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    renderCheckout(slow);
    await fillCard(user, "4111111111111111");
    await user.click(screen.getByRole("button", { name: "Pay ₦39,000" }));

    expect(screen.getByTestId("payment-processing")).toHaveTextContent("Contacting your bank");
    expect(screen.getByRole("button", { name: "Processing…" })).toBeDisabled();
    expect(screen.getByRole("radio", { name: "Bank transfer" })).toBeDisabled();
    await act(async () => finish());
    expect(await screen.findByTestId("payment-success")).toBeInTheDocument();
  });

  it("pays by bank transfer to the demo account", async () => {
    completePayment.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    renderCheckout();
    await user.click(screen.getByRole("radio", { name: "Bank transfer" }));
    expect(screen.getByTestId("transfer-account")).toHaveTextContent("Demo account");
    expect(screen.getByTestId("transfer-account-number")).toHaveTextContent("9912345678");
    await user.click(screen.getByRole("button", { name: "I've made the transfer" }));
    expect(await screen.findByTestId("payment-success")).toBeInTheDocument();
    expect(completePayment.mock.calls[0][1]).toMatchObject({ method: "bank_transfer" });
  });

  it("tells you when the hold ran out", async () => {
    completePayment.mockResolvedValue({ ok: false, error: "expired" });
    const user = userEvent.setup();
    renderCheckout();
    await fillCard(user, "4111111111111111");
    await user.click(screen.getByRole("button", { name: "Pay ₦39,000" }));
    expect(await screen.findByTestId("hold-expired")).toHaveTextContent(
      "Your seat hold expired. Please select your seats again.",
    );
    expect(screen.getByRole("link", { name: "Select seats again" })).toHaveAttribute(
      "href",
      "/trips/0b7d4c35-9a52-4f8e-8d4b-7c106f1c2a9e",
    );
  });
});

describe("Checkout: OPay and crypto (demo)", () => {
  it("pays with OPay and sends only the payment result, not the phone number", async () => {
    const user = userEvent.setup();
    completePayment.mockResolvedValue({ ok: true });
    renderCheckout();
    await user.click(screen.getByRole("radio", { name: "OPay" }));
    await user.type(screen.getByLabelText("OPay phone number"), "0803 123 4567");
    await user.click(screen.getByRole("button", { name: /Send payment request for ₦39,000/ }));
    await vi.waitFor(() => expect(completePayment).toHaveBeenCalledTimes(1));
    const [ref, result] = completePayment.mock.calls[0];
    expect(ref).toBe("JJ-4KQ9TX");
    expect(result).toMatchObject({ status: "success", method: "opay", amountNgn: 39_000 });
    expect(JSON.stringify(result)).not.toMatch(/803|1234567/);
  });

  it("shows a declined OPay request and keeps the seats held", async () => {
    const user = userEvent.setup();
    renderCheckout();
    await user.click(screen.getByRole("radio", { name: "OPay" }));
    await user.type(screen.getByLabelText("OPay phone number"), "0800 000 0000");
    await user.click(screen.getByRole("button", { name: /Send payment request/ }));
    expect(await screen.findByTestId("payment-error")).toHaveTextContent("declined in OPay");
    expect(completePayment).not.toHaveBeenCalled();
  });

  it("quotes crypto at the demo rate with a demo address, then simulates the payment", async () => {
    const user = userEvent.setup();
    completePayment.mockResolvedValue({ ok: true });
    renderCheckout();
    await user.click(screen.getByRole("radio", { name: "Crypto" }));
    expect(screen.getByTestId("crypto-amount")).toHaveTextContent("24.38 USDT"); // 39,000 / 1,600 = 24.375 -> up
    await user.click(screen.getByRole("radio", { name: "BTC" }));
    expect(screen.getByTestId("crypto-amount")).toHaveTextContent("0.00024375 BTC");
    expect(screen.getByTestId("crypto-address")).toHaveTextContent(/^DEMO/);
    await user.click(screen.getByRole("button", { name: "Simulate payment received" }));
    await vi.waitFor(() => expect(completePayment).toHaveBeenCalledWith("JJ-4KQ9TX", expect.objectContaining({ method: "crypto", amountNgn: 39_000 })));
  });
});
