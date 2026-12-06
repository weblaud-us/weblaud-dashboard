import { describe, expect, it } from "vitest";
import type { Contract } from "./types";
import {
  awaitsClientSignature,
  awaitsCountersignature,
  byAttentionThenRecency,
  documentTypeLabel,
  hasSignedCopy,
} from "./documents";

const doc = (overrides: Partial<Contract> = {}): Contract =>
  ({
    _id: "a",
    organization: "org",
    title: "Master Service Agreement",
    type: "contract",
    status: "sent",
    version: 1,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    ...overrides,
  }) as Contract;

describe("awaitsClientSignature", () => {
  it("is true only for a live, sent document", () => {
    expect(awaitsClientSignature(doc())).toBe(true);
    expect(awaitsClientSignature(doc({ status: "draft" }))).toBe(false);
    expect(awaitsClientSignature(doc({ status: "client_signed" }))).toBe(false);
    expect(awaitsClientSignature(doc({ status: "accepted" }))).toBe(false);
    expect(awaitsClientSignature(doc({ status: "declined" }))).toBe(false);
    expect(awaitsClientSignature(doc({ status: "void" }))).toBe(false);
  });

  /**
   * The backend refuses an expired signature (ContractService.sign throws
   * GoneException), so offering the form would only produce an error the
   * signer can do nothing about.
   */
  it("is false once expired, even though the document is still 'sent'", () => {
    expect(awaitsClientSignature(doc({ isExpired: true }))).toBe(false);
  });
});

describe("awaitsCountersignature", () => {
  it("is true only between the client's signature and WebLaud's", () => {
    expect(awaitsCountersignature(doc({ status: "client_signed" }))).toBe(true);
    expect(awaitsCountersignature(doc({ status: "sent" }))).toBe(false);
    expect(awaitsCountersignature(doc({ status: "accepted" }))).toBe(false);
  });
});

describe("hasSignedCopy", () => {
  it("exists from the client's signature onwards", () => {
    expect(hasSignedCopy(doc({ status: "client_signed" }))).toBe(true);
    expect(hasSignedCopy(doc({ status: "accepted" }))).toBe(true);
    expect(hasSignedCopy(doc({ status: "sent" }))).toBe(false);
    expect(hasSignedCopy(doc({ status: "declined" }))).toBe(false);
  });
});

describe("documentTypeLabel", () => {
  it("names each kind, and falls back to Contract for pre-type records", () => {
    expect(documentTypeLabel("nda")).toBe("NDA");
    expect(documentTypeLabel("quotation")).toBe("Quotation");
    expect(documentTypeLabel("sow")).toBe("Statement of work");
    // Documents created before `type` existed carry no value at all.
    expect(documentTypeLabel(undefined)).toBe("Contract");
  });
});

describe("byAttentionThenRecency", () => {
  it("floats anything awaiting a signature above everything else", () => {
    const older = doc({ _id: "old", status: "sent", createdAt: "2026-01-01T00:00:00.000Z" });
    const newerSigned = doc({
      _id: "new",
      status: "accepted",
      createdAt: "2026-11-01T00:00:00.000Z",
    });

    expect([newerSigned, older].sort(byAttentionThenRecency).map((d) => d._id)).toEqual([
      "old",
      "new",
    ]);
  });

  it("orders the rest newest first", () => {
    const a = doc({ _id: "a", status: "accepted", createdAt: "2026-01-01T00:00:00.000Z" });
    const b = doc({ _id: "b", status: "accepted", createdAt: "2026-06-01T00:00:00.000Z" });

    expect([a, b].sort(byAttentionThenRecency).map((d) => d._id)).toEqual(["b", "a"]);
  });
});
