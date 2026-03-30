import { In, Repository } from 'typeorm';
import { DepartmentEntity } from '../../database/entities/department.entity';
import { AgendaItemEntity } from '../../database/entities/agenda-item.entity';

export function departmentsToHandlingSummaries(
  depts: DepartmentEntity[],
): { id: number; name: string; code: string | null }[] {
  return depts.map((d) => ({
    id: d.id,
    name: d.name,
    code: d.code ?? null,
  }));
}

/** 안건 목록 배치: 담당 부서 ID → DepartmentEntity[] (ID 순서 유지) */
export async function batchResolveHandlingDepartmentEntities(
  departmentRepository: Repository<DepartmentEntity>,
  items: AgendaItemEntity[],
): Promise<Map<number, DepartmentEntity[]>> {
  const byAgendaId = new Map<number, DepartmentEntity[]>();
  for (const a of items) {
    byAgendaId.set(a.id, []);
  }
  const idSet = new Set<number>();
  for (const a of items) {
    for (const id of a.handlingDepartmentIds ?? []) {
      if (typeof id === 'number' && !Number.isNaN(id)) {
        idSet.add(id);
      }
    }
  }
  if (idSet.size === 0) {
    return byAgendaId;
  }
  const depts = await departmentRepository.findBy({ id: In([...idSet]) });
  const byId = new Map(depts.map((d) => [d.id, d]));
  for (const a of items) {
    const list = (a.handlingDepartmentIds ?? [])
      .map((id) => byId.get(id))
      .filter((d): d is DepartmentEntity => !!d);
    byAgendaId.set(a.id, list);
  }
  return byAgendaId;
}
