/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const policy = require("../../.facilities-build/modules/facilities/work-order-policy.js");
const order = (overrides = {}) => ({id:"wo-1",organizationId:"org-1",propertyId:"property-1",assetId:"asset-1",priority:"NORMAL",status:"REQUESTED",...overrides});
const manager = {organizationId:"org-1",propertyId:"property-1",staffId:"manager-1",role:"MANAGER"};
const technician = {organizationId:"org-1",propertyId:"property-1",staffId:"tech-1",role:"TECHNICIAN"};
test("validates work order identity and unique parts", () => {
 assert.deepEqual(policy.validateWorkOrder(order()),[]);
 assert.ok(policy.validateWorkOrder(order({requiredParts:["part-a","part-a"]})).length);
});
test("requires manager approval and assignment before technician execution", () => {
 assert.throws(()=>policy.transitionWorkOrder(order(),"APPROVED",technician),/Only a manager/);
 const approved=policy.transitionWorkOrder(order(),"APPROVED",manager);
 const assigned=policy.assignWorkOrder(approved,"tech-1",manager);
 assert.equal(assigned.status,"ASSIGNED");
 assert.equal(policy.transitionWorkOrder(assigned,"IN_PROGRESS",technician).status,"IN_PROGRESS");
 assert.equal(policy.transitionWorkOrder({...assigned,status:"IN_PROGRESS"},"COMPLETED",technician).status,"COMPLETED");
});
test("rejects cross-property actors and unauthorized completion", () => {
 assert.throws(()=>policy.transitionWorkOrder(order(),"APPROVED",{...manager,propertyId:"property-2"}),/work order organization and property/);
 assert.throws(()=>policy.transitionWorkOrder({...order(),status:"IN_PROGRESS",assignedStaffId:"tech-2"},"COMPLETED",technician),/assigned technician/);
});
test("enforces hold and terminal states", () => {
 assert.equal(policy.transitionWorkOrder({...order(),status:"ASSIGNED",assignedStaffId:"tech-1"},"ON_HOLD",technician).status,"ON_HOLD");
 assert.throws(()=>policy.transitionWorkOrder({...order(),status:"COMPLETED"},"ASSIGNED",manager),/cannot transition/);
});
