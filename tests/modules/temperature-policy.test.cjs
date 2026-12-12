/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const policy = require("../../.food-safety-build/modules/food-safety/temperature-policy.js");
const observation = (overrides = {}) => ({id:"obs-1",organizationId:"org-1",propertyId:"property-1",recordedAt:"2026-12-12T10:00:00Z",measuredValue:4,unit:"C",lowerLimit:0,upperLimit:5,...overrides});
test("assesses temperature against configured limits without hard-coded jurisdiction values", () => {
 assert.equal(policy.assessTemperature(observation()).compliant,true);
 assert.equal(policy.assessTemperature(observation({measuredValue:7})).deviation,"HIGH");
 assert.equal(policy.assessTemperature(observation({measuredValue:-1})).deviation,"LOW");
 assert.ok(policy.assessTemperature(observation({upperLimit:-2})).errors.length);
});
test("rejects malformed timestamps and non-finite measurements", () => {
 assert.ok(policy.assessTemperature(observation({recordedAt:"2026-12-12T10:00:00"})).errors.length);
 assert.ok(policy.assessTemperature(observation({measuredValue:Number.NaN})).errors.length);
});
test("requires an independent authorized verifier for corrective action", () => {
 const action={id:"ca-1",organizationId:"org-1",propertyId:"property-1",observationId:"obs-1",description:"Recheck storage unit",ownerId:"owner-1",status:"IN_PROGRESS"};
 assert.throws(()=>policy.transitionCorrectiveAction(action,"VERIFIED",{organizationId:"org-1",propertyId:"property-1",userId:"owner-1",canVerify:true}),/reviewer independent/);
 assert.equal(policy.transitionCorrectiveAction(action,"VERIFIED",{organizationId:"org-1",propertyId:"property-1",userId:"reviewer-1",canVerify:true}).status,"VERIFIED");
});
