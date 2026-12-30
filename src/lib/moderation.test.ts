import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  appendReason,
  AUTHOR_DELETED,
  checkCommentText,
  checkListingText,
  decideListingStatus,
  decideUserBusinessStatus,
  isAuthorDeleted,
  decideStatus,
  listingReasonMessages,
  reasonMessages,
  isTrustedReporter,
  shouldHideForReports,
  type ModerationInput,
} from "./moderation";

const codes = (text: string) => checkCommentText(text).map((i) => i.code);

describe("checkCommentText", () => {
  it("passes factual comments", () => {
    for (const text of [
      "Paid weekly with payslips. Rain days unpaid.",
      "$30.50/h, about 38 hours a week from March to May 2025.",
      "Worked 2025-2026 season near Coffs Harbour. Fair Work rates applied.",
      "Start at 6am, finish by 2pm in summer. Payslips every Friday.",
      "Rent of $150 taken out of each pay. Shared rooms for 6 people.",
      "Pig farm, early starts. Canola and rapeseed harvest in October.",
      "The owner was fair about breaks. The manager changed the roster weekly.",
      "",
    ]) {
      assert.deepEqual(codes(text), [], text);
    }
  });

  it("flags phone numbers", () => {
    for (const text of [
      "Call 0412 345 678 for work",
      "text me 0412345678",
      "+61 412 345 678",
      "office (07) 4123 4567",
      "ring 02 9876 5432",
      "1300 123 456",
      "local 9876 5432",
      "call 0412-345-678 then 38 hours",
    ]) {
      assert.ok(codes(text).includes("phone"), text);
    }
  });

  it("flags emails and links", () => {
    assert.deepEqual(codes("write to jobs@farm.com.au"), ["email"]);
    assert.deepEqual(codes("see https://example.org/jobs"), ["url"]);
    assert.deepEqual(codes("apply at www.somefarm.au"), ["url"]);
    assert.deepEqual(codes("check somefarm.com"), ["url"]);
  });

  it("flags insults and criminal accusations", () => {
    for (const text of [
      "The supervisor is an idiot",
      "Total scammers, avoid",
      "They stole our wages",
      "This place is a fraud",
      "fucking awful",
      "a real slave driver",
    ]) {
      assert.ok(codes(text).includes("abusive"), text);
    }
  });

  it("flags people's names", () => {
    for (const text of [
      "Mr Smith never paid overtime",
      "the manager John yelled every day",
      "Owner is Dave, he pays in cash",
      "ask for a guy named Steve",
      "our team leader Priya was fine",
    ]) {
      assert.ok(codes(text).includes("person_name"), text);
    }
  });

  it("flags shouting and spam", () => {
    assert.ok(
      codes("NEVER WORK HERE THEY DON'T PAY ANYTHING").includes("shouting"),
    );
    assert.ok(!codes("Paid in AUD via ABN, no TFN asked").includes("shouting"));
    assert.ok(codes("worst place everrrrrrr").includes("spam"));
    assert.ok(codes("bad bad bad bad pay").includes("spam"));
  });

  it("returns a fix for each issue", () => {
    const [issue] = checkCommentText("Call 0412 345 678");
    assert.equal(issue?.fix, "Remove the phone number.");
  });
});

describe("decideStatus", () => {
  const base: ModerationInput = {
    comment: "Paid weekly with payslips.",
    isNewAccount: false,
    otherNewAccountsOnBusiness: 0,
    payType: "hourly",
    hourlyRate: 30,
  };

  it("publishes a clean review", () => {
    assert.deepEqual(decideStatus(base), {
      status: "published",
      reason: "clean",
    });
    assert.equal(decideStatus({ ...base, comment: null }).status, "published");
  });

  it("holds on text issues", () => {
    assert.deepEqual(decideStatus({ ...base, comment: "Call 0412 345 678" }), {
      status: "held",
      reason: "text:phone",
    });
  });

  it("publishes reviews from brand-new accounts", () => {
    assert.deepEqual(decideStatus({ ...base, isNewAccount: true }), {
      status: "published",
      reason: "clean",
    });
  });

  it("publishes many reviews of one business by established accounts", () => {
    assert.equal(
      decideStatus({ ...base, otherNewAccountsOnBusiness: 10 }).status,
      "published",
    );
  });

  it("holds the third new account reviewing a business in a short time", () => {
    const newcomer = { ...base, isNewAccount: true };
    assert.equal(
      decideStatus({ ...newcomer, otherNewAccountsOnBusiness: 1 }).status,
      "published",
    );
    assert.deepEqual(
      decideStatus({ ...newcomer, otherNewAccountsOnBusiness: 2 }),
      { status: "held", reason: "abuse:burst" },
    );
  });

  it("holds implausible hourly pay, but not underpayment", () => {
    assert.equal(decideStatus({ ...base, hourlyRate: 12 }).status, "published");
    assert.equal(decideStatus({ ...base, hourlyRate: 2 }).status, "held");
    assert.equal(decideStatus({ ...base, hourlyRate: 150 }).status, "held");
    assert.equal(
      decideStatus({ ...base, payType: "piece", hourlyRate: null }).status,
      "published",
    );
  });

  it("combines reasons", () => {
    assert.equal(
      decideStatus({
        ...base,
        comment: "jobs@farm.com",
        isNewAccount: true,
        otherNewAccountsOnBusiness: 4,
      }).reason,
      "text:email,abuse:burst",
    );
  });
});

describe("reasonMessages", () => {
  it("shows text fixes and a generic message for abuse signals", () => {
    assert.deepEqual(reasonMessages("clean"), []);
    assert.deepEqual(reasonMessages(null), []);
    assert.deepEqual(
      reasonMessages("text:phone,abuse:new_account,abuse:volume"),
      ["Remove the phone number.", "Extra check: we look at a few reviews by hand."],
    );
    assert.deepEqual(reasonMessages("abuse:burst"), [
      "Extra check: we look at a few reviews by hand.",
    ]);
    assert.equal(
      reasonMessages("abuse:burst").some((m) => /new account/i.test(m)),
      false,
    );
  });
});

describe("isTrustedReporter", () => {
  it("needs an account of 7+ days with at least one published review", () => {
    assert.equal(isTrustedReporter({ accountAgeDays: 30, publishedReviews: 1 }), true);
    assert.equal(isTrustedReporter({ accountAgeDays: 6.9, publishedReviews: 3 }), false);
    assert.equal(isTrustedReporter({ accountAgeDays: 30, publishedReviews: 0 }), false);
    assert.equal(isTrustedReporter({ accountAgeDays: 7, publishedReviews: 1 }), true);
  });
});

describe("shouldHideForReports", () => {
  it("hides a published review once 2 different users report it", () => {
    assert.equal(shouldHideForReports(1, "published"), false);
    assert.equal(shouldHideForReports(2, "published"), true);
    assert.equal(shouldHideForReports(3, "published"), true);
  });

  it("never changes reviews that aren't published", () => {
    assert.equal(shouldHideForReports(2, "hidden"), false);
    assert.equal(shouldHideForReports(5, "removed"), false);
    assert.equal(shouldHideForReports(5, "held"), false);
  });
});

describe("isAuthorDeleted", () => {
  it("detects the author's delete among other decisions", () => {
    assert.equal(isAuthorDeleted(appendReason("clean", AUTHOR_DELETED)), true);
    assert.equal(isAuthorDeleted("clean,reports:hidden"), false);
    assert.equal(isAuthorDeleted(null), false);
  });
});

const listingCodes = (text: string) => checkListingText(text).map((i) => i.code);

describe("checkListingText", () => {
  it("passes ordinary service listings", () => {
    for (const text of [
      "2009 Toyota Hiace campervan, rego until March, new tyres.",
      "Surf lessons for beginners at Bondi, boards and wetsuits included.",
      "Room in a shared house in Fremantle, $180 a week, bills included.",
      "End of lease cleaning, I bring my own products.",
      "Bike repairs and tune-ups, flat tyres fixed the same day.",
    ]) {
      assert.deepEqual(listingCodes(text), [], text);
    }
  });

  it("flags prohibited services", () => {
    assert.ok(listingCodes("Cheap lifts from Sydney to Byron").includes("prohibited"));
    assert.ok(listingCodes("Relaxing massage at your hostel").includes("prohibited"));
    assert.ok(listingCodes("Selling a case of beer, unopened").includes("prohibited"));
    assert.ok(listingCodes("Visa advice for your second year").includes("prohibited"));
    assert.ok(listingCodes("We are hiring fruit pickers").includes("prohibited"));
  });

  it("asks to move contact details to the Contact field", () => {
    const issues = checkListingText("Call me on 0412 345 678");
    assert.deepEqual(issues.map((i) => i.code), ["phone"]);
    assert.match(issues[0]!.fix, /Contact field/);
  });
});

describe("decideListingStatus", () => {
  const clean = {
    title: "Surf lessons",
    description: "Beginner lessons at Bondi, boards included.",
    accountAgeHours: 500,
  };

  it("publishes a clean listing", () => {
    assert.deepEqual(decideListingStatus(clean), {
      status: "published",
      reason: "clean",
    });
  });

  it("holds prohibited services, contact details in the text and new accounts", () => {
    assert.deepEqual(
      decideListingStatus({ ...clean, title: "Airport transfers" }),
      { status: "held", reason: "text:prohibited" },
    );
    assert.deepEqual(
      decideListingStatus({ ...clean, description: "Email me: a@b.com" }),
      { status: "held", reason: "text:email" },
    );
    assert.deepEqual(decideListingStatus({ ...clean, accountAgeHours: 2 }), {
      status: "held",
      reason: "abuse:new_account",
    });
  });

  it("explains held listings, abuse signals generically", () => {
    const messages = listingReasonMessages("text:phone,abuse:new_account");
    assert.equal(messages.length, 2);
    assert.match(messages[0]!, /Contact field/);
    assert.doesNotMatch(messages[1]!, /24/);
  });
});

describe("decideUserBusinessStatus", () => {
  const base = { name: "Sunny Acres Farm", address: "12 Example Rd", locality: "Bundaberg", duplicateNearby: false };

  it("publishes a clean business with no duplicate nearby", () => {
    assert.deepEqual(decideUserBusinessStatus(base), { status: "published", reasons: [] });
  });

  it("keeps names of people and acronyms (common in business names)", () => {
    const d = decideUserBusinessStatus({ ...base, name: "Joe Smith's Farm", address: null, locality: null });
    assert.equal(d.status, "published");
    assert.equal(decideUserBusinessStatus({ ...base, name: "KFC" }).status, "published");
  });

  it("holds a possible duplicate", () => {
    assert.deepEqual(decideUserBusinessStatus({ ...base, duplicateNearby: true }), {
      status: "pending",
      reasons: ["duplicate_nearby"],
    });
  });

  it("holds contact details or insults in the text", () => {
    assert.deepEqual(decideUserBusinessStatus({ ...base, name: "Call 0412 345 678" }).reasons, ["text:phone"]);
    assert.deepEqual(decideUserBusinessStatus({ ...base, address: "www.example.com" }).reasons, ["text:url"]);
    assert.deepEqual(decideUserBusinessStatus({ ...base, name: "Stupid Farm" }).reasons, ["text:abusive"]);
  });
});
