export type ComparisonOperator = '>' | '<' | '>=' | '<=' | '==' | '!=';
export type LogicalOperator = 'AND' | 'OR';
export type EventSeverity = 'info' | 'warning' | 'critical';

export interface EventCondition {
  condition_id?: number;
  group_index: number;
  group_operator: LogicalOperator;
  sensor_id: number | null;
  sensor_name?: string;
  machine_id?: number | null;
  machine_name?: string;
  operator: ComparisonOperator;
  threshold: number | null;
  delay_minutes: number;
}

export interface RepeatConfig {
  enabled: boolean;
  frequency: number;
  unit: 'minutes' | 'hours';
}

export interface EventRuleActions {
  /** Notificación en la app (push) al dispararse y al resolverse. */
  sendPush?: boolean;
  sendEmail: boolean;
  emailList: string;
  emailSubject: string;
  emailBody: string;
  sendRecoveryEmail: boolean;
  recoverySubject: string;
  recoveryBody: string;
  repeat: RepeatConfig;
}

export interface EventRule {
  event_id?: number;
  organization_id: number;
  name: string;
  description?: string;
  severity: EventSeverity;
  logical_operator: LogicalOperator;
  is_enabled: boolean;
  actions: EventRuleActions;
  conditions: EventCondition[];
  created_by?: number;
  created_at?: string;
  updated_at?: string;
}

// Agrupación usada solo en el formulario: cada grupo combina sus condiciones con
// `operator`, y los grupos entre sí se combinan con EventRule.logical_operator.
export interface ConditionGroup {
  operator: LogicalOperator;
  conditions: EventCondition[];
}

export const SEVERITY_OPTIONS: { label: string; value: EventSeverity }[] = [
  { label: 'Información', value: 'info' },
  { label: 'Advertencia', value: 'warning' },
  { label: 'Crítico', value: 'critical' }
];

export const OPERATOR_OPTIONS: { label: string; value: ComparisonOperator; symbol: string }[] = [
  { label: 'mayor que', value: '>', symbol: '>' },
  { label: 'menor que', value: '<', symbol: '<' },
  { label: 'mayor o igual a', value: '>=', symbol: '≥' },
  { label: 'menor o igual a', value: '<=', symbol: '≤' },
  { label: 'igual a', value: '==', symbol: '=' },
  { label: 'distinto de', value: '!=', symbol: '≠' }
];

/** Texto de un operador: "mayor que". */
export function operatorLabel(op: string): string {
  return OPERATOR_OPTIONS.find(o => o.value === op)?.label || op;
}

/** Una condición en palabras: "Temperatura (Horno 1) mayor que 80 por 5 min". */
export function conditionText(c: EventCondition, unit = ''): string {
  const who = c.sensor_name ? (c.machine_name ? `${c.sensor_name} (${c.machine_name})` : c.sensor_name) : `Sensor ${c.sensor_id ?? ''}`.trim();
  const wait = Number(c.delay_minutes) > 0 ? ` por ${Number(c.delay_minutes)} min` : '';
  return `${who} ${operatorLabel(c.operator)} ${c.threshold ?? '—'}${unit ? ' ' + unit : ''}${wait}`;
}

/** La regla completa en palabras, respetando grupos: "(A y B) o C". */
export function ruleText(rule: Pick<EventRule, 'conditions' | 'logical_operator'>): string {
  const groups = groupsFromConditions(rule.conditions || []).filter(g => g.conditions.some(c => c.sensor_id));
  if (!groups.length) return 'Sin condiciones';
  const parts = groups.map(g => {
    const t = g.conditions.map(c => conditionText(c)).join(g.operator === 'OR' ? ' o ' : ' y ');
    return groups.length > 1 && g.conditions.length > 1 ? `(${t})` : t;
  });
  return parts.join(rule.logical_operator === 'OR' ? ' o ' : ' y ');
}

export function emptyActions(): EventRuleActions {
  return {
    sendPush: true,
    sendEmail: false,
    emailList: '',
    emailSubject: '',
    emailBody: '',
    sendRecoveryEmail: false,
    recoverySubject: '',
    recoveryBody: '',
    repeat: { enabled: false, frequency: 30, unit: 'minutes' }
  };
}

export function emptyCondition(): EventCondition {
  return {
    group_index: 0,
    group_operator: 'AND',
    sensor_id: null,
    machine_id: null,
    operator: '>',
    threshold: null,
    delay_minutes: 0
  };
}

export function emptyGroup(): ConditionGroup {
  return { operator: 'AND', conditions: [emptyCondition()] };
}

export function groupsFromConditions(conditions: EventCondition[]): ConditionGroup[] {
  if (!conditions || conditions.length === 0) return [emptyGroup()];

  const byGroup = new Map<number, ConditionGroup>();
  for (const condition of conditions) {
    const groupIndex = condition.group_index ?? 0;
    if (!byGroup.has(groupIndex)) {
      byGroup.set(groupIndex, { operator: condition.group_operator || 'AND', conditions: [] });
    }
    byGroup.get(groupIndex)!.conditions.push(condition);
  }
  return [...byGroup.keys()].sort((a, b) => a - b).map(key => byGroup.get(key)!);
}

export function conditionsFromGroups(groups: ConditionGroup[]): EventCondition[] {
  const conditions: EventCondition[] = [];
  groups.forEach((group, groupIndex) => {
    group.conditions.forEach(condition => {
      conditions.push({ ...condition, group_index: groupIndex, group_operator: group.operator });
    });
  });
  return conditions;
}
