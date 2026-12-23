import type { Member } from "../pages/useTeam";

export default function MemberOptions({ members }: { members: Member[] }) {
  return members.map((member) => (
    <option key={member.employeeNo} value={member.employeeNo}>{`${member.name} (${member.employeeNo})`}</option>
  ));
}
