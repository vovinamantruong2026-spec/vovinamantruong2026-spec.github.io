import assert from 'node:assert/strict';
import {reconcileAttendance,countAttendedSessions,attendanceSaveInput,restoredAttendanceDraft} from '../src/attendance.ts';
import {recoveryPlan} from '../src/recovery-plan.ts';
import {codeReservations} from '../src/student-codes.ts';
const s=(id,classId='C1')=>({kind:'student',id,data:{id:'Code-'+id,name:id,classId}});
const draft={status:'draft',classId:'C1',rows:[{studentUid:'S1',status:'present',note:'kept'},{studentUid:'M',status:'excused',makeup:true},{studentUid:'OLD',status:'absent'}]};
const students=[s('S1'),s('S2'),s('M','C2'),s('OLD','C2')];
const next=reconcileAttendance(draft,students);assert.deepEqual(next.rows.map(r=>[r.studentUid,r.status]),[['S1','present'],['M','excused'],['S2','unmarked']]);assert.equal(next.rows[0].note,'kept');assert.equal(reconcileAttendance(next,students),next);const final={...draft,status:'final'};assert.equal(reconcileAttendance(final,students),final);assert.equal(reconcileAttendance(next,[s('S1'),s('M','C2')]).rows.some(r=>r.studentUid==='S2'),false);
assert.throws(()=>codeReservations([s('A'),{...s('B'),data:{...s('B').data,id:'code-a'}}]),/trùng/);
const valid={format:'antruong-v2',records:[{kind:'class',id:'C1',data:{name:'Class'}},s('S1'),{kind:'attendance',id:'DATE_C1',data:{classId:'C1',status:'draft',rows:[{studentUid:'S1',status:'present'}]}}]};
assert.equal(recoveryPlan(valid).counts.students,1);assert.throws(()=>recoveryPlan({...valid,records:[...valid.records,s('S1')]}),/trùng/);assert.throws(()=>recoveryPlan({...valid,records:valid.records.filter(r=>r.kind!=='student')}),/Điểm danh/);assert.equal(recoveryPlan({...valid,records:[{...s('S1'),data:{...s('S1').data,password:'never-store'}},valid.records[0]]}).rows[0].data.password,undefined);
console.log('PASS: roster additions/transfers/deletions preserve marks, makeup and final sessions; normalized duplicate codes rejected; recovery validates links, duplicates and strips secrets');

const present = {studentUid:'S1',status:'present'};
const session = (date, rows, settings={}) => ({data:{date,rows,status:'final',...settings}});
assert.deepEqual([...countAttendedSessions([
 session('2026-12-01',[present,present,{studentUid:'S2',status:'absent'}],{classId:'C1'}),
 session('2026-12-01',[{...present,makeup:true}],{classId:'C2'}),
 session('2026-12-02',[present],{status:'draft'}),
 session('2026-12-03',[present],{deleted:true}),
 session('2026-11-30',[present]),
], '2026-12')], [['S1',2]]);

const firstShift = {date:'2026-12-04',classId:'C1',version:0,status:'draft',rows:[present]};
const secondShift = {...firstShift,shift:2};
const savedFirstShift = attendanceSaveInput(firstShift,firstShift.date,'C1',true);
const savedSecondShift = attendanceSaveInput(secondShift,firstShift.date,'C1',true,2);
assert.equal(savedFirstShift.id,'2026-12-04_C1');
assert.equal(savedSecondShift.id,'2026-12-04_C1~ca~2');
assert.equal(restoredAttendanceDraft(secondShift,firstShift),null);
assert.throws(()=>attendanceSaveInput(firstShift,firstShift.date,'C1',true,2),/Đang tải/);
assert.equal(countAttendedSessions([savedFirstShift,savedSecondShift],'2026-12').get('S1'),2);

const history = [savedFirstShift, savedSecondShift, session('2026-11-30',[{...present,makeup:true}]), session('2025-12-04',[present])];
assert.equal(countAttendedSessions(history,'2026-12').get('S1'),2);
assert.equal(countAttendedSessions(history,'2026').get('S1'),3);
assert.equal(countAttendedSessions(history,null).get('S1'),4);
