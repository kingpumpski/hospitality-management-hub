/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const policy = require("../../.folio-build/modules/hotel-pms/folio-policy.js");
const { money } = require("../../.folio-build/modules/commerce/money.js");
const folio = (overrides = {}) => ({id:"folio-1",organizationId:"org-1",propertyId:"property-1",guestProfileId:"guest-1",currency:"GHS",status:"OPEN",entries:[],...overrides});
const entry = (type, amountMinor, overrides = {}) => ({id:"entry-"+type,organizationId:"org-1",propertyId:"property-1",folioId:"folio-1",guestProfileId:"guest-1",sourceType:"POS_ORDER",sourceId:"order-1",type,amount:money(amountMinor,"GHS"),occurredAt:"2026-12-12T10:00:00Z",description:type,...overrides});
test("posts charges and payments and calculates the outstanding balance", () => {
 let f=policy.postFolioEntry(folio(),entry("CHARGE",12500));
 f=policy.postFolioEntry(f,entry("PAYMENT",5000,{id:"payment-1",sourceType:"PAYMENT",sourceId:"pay-1"}));
 const balance=policy.calculateFolioBalance(f);
 assert.equal(balance.charges.amountMinor,12500);
 assert.equal(balance.payments.amountMinor,5000);
 assert.equal(balance.outstanding.amountMinor,7500);
});
test("enforces tenant scope, currency, idempotency and no overpayment", () => {
 assert.throws(()=>policy.postFolioEntry(folio(),entry("CHARGE",100,{propertyId:"other"})),/scope/);
 assert.throws(()=>policy.postFolioEntry(folio(),entry("CHARGE",100,{amount:money(100,"USD")})),/currency/);
 const f=policy.postFolioEntry(folio(),entry("CHARGE",1000));
 assert.throws(()=>policy.postFolioEntry(f,entry("CHARGE",1000)),/Duplicate/);
 assert.throws(()=>policy.postFolioEntry(f,entry("PAYMENT",1001,{sourceType:"PAYMENT",sourceId:"pay-2"})),/cannot exceed/);
});
test("closes only a settled folio and prevents further postings", () => {
 let f=policy.postFolioEntry(folio(),entry("CHARGE",1000));
 assert.throws(()=>policy.closeFolio(f),/zero/);
 f=policy.postFolioEntry(f,entry("PAYMENT",1000,{id:"payment",sourceType:"PAYMENT",sourceId:"pay-1"}));
 f=policy.closeFolio(f);
 assert.equal(f.status,"CLOSED");
 assert.throws(()=>policy.postFolioEntry(f,entry("CHARGE",1,{id:"late",sourceId:"late"})),/open folio/);
});
test("rejects invalid entry timestamps and duplicate entry identifiers", () => {
 assert.ok(policy.validateFolio(folio({entries:[entry("CHARGE",1,{occurredAt:"2026-12-12T10:00:00"})]})).some(e=>e.includes("explicit-timezone")));
 assert.ok(policy.validateFolio(folio({entries:[entry("CHARGE",1),entry("PAYMENT",1,{id:"entry-CHARGE"})]})).some(e=>e.includes("identifiers must be unique")));
});
