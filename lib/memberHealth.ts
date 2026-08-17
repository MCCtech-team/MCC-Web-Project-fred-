import type { AttendanceRecord, AttendanceSession, Member, MemberHealthSnapshot } from "./types";

export function healthColorFromAttendance(attendanceCount: number, expectedAttendanceCount: number): MemberHealthSnapshot["healthStatus"] {
  const missed = Math.max(expectedAttendanceCount - attendanceCount, 0);
  if (missed >= 3) return "red";
  if (missed >= 2 || attendanceCount < Math.ceil(expectedAttendanceCount / 2)) return "yellow";
  return "green";
}

export function calculateMemberHealth(member: Member, sessions: AttendanceSession[], records: AttendanceRecord[]): MemberHealthSnapshot {
  const now = new Date();
  const periodEnd = now.toISOString().slice(0, 10);
  const periodStartDate = new Date(now);
  periodStartDate.setDate(periodStartDate.getDate() - 60);
  const periodStart = periodStartDate.toISOString().slice(0, 10);
  const expectedSessions = sessions.filter((session) => session.eventDate >= periodStart && session.eventDate <= periodEnd);
  const memberRecords = records.filter((record) => record.personType === "member" && record.personId === member.id && record.scanTime.slice(0, 10) >= periodStart);
  const expectedAttendanceCount = Math.max(expectedSessions.length, 1);
  const attendanceCount = memberRecords.filter((record) => record.attendanceStatus === "present" || record.attendanceStatus === "late").length;
  const missedCount = Math.max(expectedAttendanceCount - attendanceCount, 0);
  const healthStatus = member.membershipStatus === "inactive" || member.membershipStatus === "archived" ? "red" : healthColorFromAttendance(attendanceCount, expectedAttendanceCount);

  return {
    id: `health-${member.id}-${periodEnd}`,
    memberId: member.id,
    periodStart,
    periodEnd,
    attendanceCount,
    expectedAttendanceCount,
    missedCount,
    healthStatus,
    reason: healthStatus === "green" ? "Consistent attendance in the current review window." : healthStatus === "yellow" ? "Irregular attendance or two recent missed expected meetings." : "Three or more missed expected meetings or inactive membership status.",
    generatedAt: new Date().toISOString()
  };
}

export function calculateAllMemberHealth(members: Member[], sessions: AttendanceSession[], records: AttendanceRecord[]) {
  return members.map((member) => calculateMemberHealth(member, sessions, records));
}

export function getFollowUpPriorityList(snapshots: MemberHealthSnapshot[]) {
  return snapshots.filter((snapshot) => snapshot.healthStatus === "red" || snapshot.healthStatus === "yellow").sort((a, b) => b.missedCount - a.missedCount);
}
