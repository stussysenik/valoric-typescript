export type PacketLane = 'core' | 'surface' | 'adapter' | 'agent' | 'factory' | 'evidence' | 'growth' | 'product';
export type PacketStatus = 'ready' | 'blocked' | 'green' | 'refused';

export type WorkPacket = Readonly<{
  id: string;
  lane: PacketLane;
  objective: string;
  owner: string;
  dependsOn: readonly string[];
  inputs: readonly string[];
  outputs: readonly string[];
  refusalCases: readonly string[];
  gate: string;
  launchMetric: string;
}>;

export type PacketReport = Readonly<{
  packet: WorkPacket;
  status: PacketStatus;
  evidence: readonly string[];
  notProven: readonly string[];
}>;

export function validatePackets(packets: readonly WorkPacket[]): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const packet of packets) {
    if (ids.has(packet.id)) errors.push(`duplicate packet ${packet.id}`);
    ids.add(packet.id);
    if (!packet.objective || !packet.owner || !packet.gate || !packet.launchMetric) {
      errors.push(`${packet.id} is missing a required field`);
    }
    for (const dependency of packet.dependsOn) {
      if (!ids.has(dependency) && !packets.some((candidate) => candidate.id === dependency)) {
        errors.push(`${packet.id} depends on missing packet ${dependency}`);
      }
    }
  }
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const byId = new Map(packets.map((packet) => [packet.id, packet]));
  const visit = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    for (const dependency of byId.get(id)?.dependsOn ?? []) {
      if (visit(dependency)) return true;
    }
    visiting.delete(id);
    visited.add(id);
    return false;
  };
  if (packets.some((packet) => visit(packet.id))) errors.push('dependency cycle detected');
  return [...new Set(errors)];
}

export function readyPackets(packets: readonly WorkPacket[], completed: ReadonlySet<string>): string[] {
  return packets
    .filter((packet) => !completed.has(packet.id) && packet.dependsOn.every((id) => completed.has(id)))
    .map((packet) => packet.id);
}

export function formatReport(report: PacketReport): string {
  const lines = [`PACKET ${report.packet.id} [${report.status}]`];
  if (report.evidence.length > 0) lines.push(`PROVEN: ${report.evidence.join('; ')}`);
  if (report.notProven.length > 0) lines.push(`NOT PROVEN: ${report.notProven.join('; ')}`);
  return lines.join('\n');
}
