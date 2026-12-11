/* eslint-disable @typescript-eslint/no-require-imports */
const test=require("node:test"); const assert=require("node:assert/strict");
const {filterAndSortAvailabilityRooms}=require("../../.availability-build/modules/hotel-pms/availability-results-policy.js");
const rooms=[
{id:"a",number:"102",floor:1,type:"Deluxe",operationalStatus:"CLEAN",reservationWindowAvailable:false,reservationConflicts:[{}]},
{id:"b",number:"12",floor:2,type:"Suite",operationalStatus:"CLEAN",reservationWindowAvailable:true,reservationConflicts:[]},
{id:"c",number:"2",floor:null,type:"Standard",operationalStatus:"MAINTENANCE",reservationWindowAvailable:true,reservationConflicts:[]},
];
test("searches room number, type, floor, status and availability label",()=>{
 assert.deepEqual(filterAndSortAvailabilityRooms(rooms,{query:"deluxe"}),[rooms[0]]);
 assert.deepEqual(filterAndSortAvailabilityRooms(rooms,{query:"2"}).map(r=>r.id),["c","b","a"]);
 assert.deepEqual(filterAndSortAvailabilityRooms(rooms,{query:"maintenance"}),[rooms[2]]);
 assert.deepEqual(filterAndSortAvailabilityRooms(rooms,{query:"no reservation conflict"}),[rooms[2],rooms[1]]);
});
test("filters available and booked rooms without changing reservation data",()=>{
 assert.deepEqual(filterAndSortAvailabilityRooms(rooms,{availability:"CLEAR"}).map(r=>r.id),["c","b"]);
 assert.deepEqual(filterAndSortAvailabilityRooms(rooms,{availability:"CONFLICT"}),[rooms[0]]);
 assert.equal(rooms[0].reservationConflicts.length,1);
});
test("sorts naturally by room, by floor with null floors last, and by status",()=>{
 assert.deepEqual(filterAndSortAvailabilityRooms(rooms).map(r=>r.number),["2","12","102"]);
 assert.deepEqual(filterAndSortAvailabilityRooms(rooms,{sortBy:"floor"}).map(r=>r.id),["a","b","c"]);
 assert.deepEqual(filterAndSortAvailabilityRooms(rooms,{sortBy:"status"}).map(r=>r.id),["b","a","c"]);
});
test("does not mutate source array and returns empty results when no rooms match",()=>{
 const original=[...rooms]; assert.deepEqual(filterAndSortAvailabilityRooms(rooms,{query:"missing"}),[]);
 filterAndSortAvailabilityRooms(rooms,{sortBy:"floor"}); assert.deepEqual(rooms,original);
});
