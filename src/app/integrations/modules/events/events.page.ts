import { ChangeDetectorRef, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonMenuButton, IonIcon, IonButton,
  IonRefresher, RefresherCustomEvent, IonRefresherContent,
  IonToggle, IonModal, IonInput, IonTextarea, IonSelect, IonSelectOption, IonSkeletonText, IonFooter,
} from '@ionic/angular/standalone';
import { Select } from 'primeng/select';
import { ThemeToggleComponent } from 'src/app/components/theme-toggle/theme-toggle.component';
import { AlertsService } from 'src/app/services/alerts.service';
import { ApiService } from 'src/app/services/api.service';
import { WebSocketService } from 'src/app/services/web-socket.service';
import { PermissionsService } from 'src/app/services/permissions.service';
import { addIcons } from 'ionicons';
import {
  addOutline, checkmark, closeOutline, trashOutline, menuOutline, copyOutline, timeOutline, flashOutline,
  notificationsOffOutline, businessOutline, searchOutline, mailOutline, alertCircleOutline, warningOutline,
  informationCircleOutline, checkmarkCircleOutline, repeatOutline, optionsOutline, hardwareChipOutline, notificationsOutline
} from 'ionicons/icons';
import { ToggleMenu } from 'src/app/models/design';
import {
  EventRule, EventCondition, ConditionGroup, SEVERITY_OPTIONS, OPERATOR_OPTIONS,
  emptyActions, emptyCondition, emptyGroup, groupsFromConditions, conditionsFromGroups, ruleText
} from 'src/app/models/event-rule';

@Component({
  selector: 'app-events',
  templateUrl: './events.page.html',
  styleUrls: ['./events.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonIcon,
    IonButton, IonRefresher, IonRefresherContent, IonMenuButton, IonToggle, IonModal, IonInput, IonTextarea, IonSelect,
    IonSelectOption, IonSkeletonText, IonFooter, Select, ThemeToggleComponent]
})
export class EventsPage {
  isLoading = true;
  searchValueEv: string = '';
  userData: any = {};
  company: any = {};
  organizationSelected: string | any = '';
  machines: any[] = [];
  eventRules: EventRule[] = [];
  filteredRules: EventRule[] = [];

  severityOptions = SEVERITY_OPTIONS;
  operatorOptions = OPERATOR_OPTIONS;

  isEditModalOpen = false;
  editingRule: EventRule | null = null;
  formModel: Partial<EventRule> = {};
  formGroups: ConditionGroup[] = [emptyGroup()];

  /** Pestaña: eventos configurados o lo que ya se disparó. */
  tab: 'rules' | 'history' = 'rules';
  statusFilter: 'all' | 'on' | 'off' = 'all';
  history: any[] = [];
  historyLoading = false;
  saving = false;
  canEdit = false;

  private wsSub: { ws: WebSocket, unsubscribe: () => void } | null = null;

  constructor(
    public alerts: AlertsService,
    private apiService: ApiService,
    private websocket: WebSocketService,
    public permissions: PermissionsService,
    private changeDetector: ChangeDetectorRef) {
    this.userData = JSON.parse(String(localStorage.getItem('userData')));
    this.company = this.userData.Company;
    this.organizationSelected = localStorage.getItem('organizationSelected')
      ? JSON.parse(localStorage.getItem('organizationSelected') || '{}')
      : this.userData.Company.Organizations[0];
    this.canEdit = this.permissions.canDo('events', 'edit', !this.permissions.isViewer());
    addIcons({
      menuOutline, timeOutline, checkmark, trashOutline, addOutline, closeOutline, copyOutline, flashOutline,
      notificationsOffOutline, businessOutline, searchOutline, mailOutline, alertCircleOutline, warningOutline,
      informationCircleOutline, checkmarkCircleOutline, repeatOutline, optionsOutline, hardwareChipOutline, notificationsOutline
    });
  }

  ionViewDidEnter() {
    this.GetEventRules();
    if (this.tab === 'history') this.loadHistory();
    this.startSubscription();
  }

  /** Cambio de organización: recarga todo y se vuelve a suscribir. */
  onOrganizationChange() {
    this.GetEventRules();
    if (this.tab === 'history') this.loadHistory();
    this.startSubscription();
  }

  setTab(tab: 'rules' | 'history') {
    this.tab = tab;
    if (tab === 'history') this.loadHistory();
  }

  async loadHistory() {
    const orgId = this.organizationSelected?.OrganizationId;
    if (!orgId) return;
    this.historyLoading = true;
    const r: any = await this.apiService.GetRequestRender(`events/history?organizations=${orgId}&page=1&limit=100`, false);
    this.historyLoading = false;
    this.history = r && !r.errorsExistFlag ? (r.items || []) : [];
  }

  get counts() {
    const on = this.eventRules.filter(r => r.is_enabled).length;
    return { all: this.eventRules.length, on, off: this.eventRules.length - on };
  }

  setStatusFilter(v: 'all' | 'on' | 'off') { this.statusFilter = v; this.applyFilter(); }

  handleRefresh(event: RefresherCustomEvent) {
    setTimeout(() => {
      this.ionViewDidEnter();
      event.target.complete();
    }, 10);
  }

  ionViewWillLeave() {
    if (this.wsSub) {
      this.wsSub.unsubscribe();
      this.wsSub = null;
    }
  }

  GetEventRules() {
    localStorage.setItem('organizationSelected', JSON.stringify(this.organizationSelected));
    const orgId = this.organizationSelected.OrganizationId;
    this.isLoading = true;

    this.apiService.GetRequestRender(`events/rules?organizations=${orgId}`).then((response: any) => {
      this.isLoading = false;
      if (response && !response.errorsExistFlag) {
        this.eventRules = response.items;
        this.applyFilter();
      } else {
        this.alerts.Error(response?.message);
      }
    });

    this.apiService.GetRequestRender(`machinesAndSensorsByOrganizations?organizations=${orgId}`, false).then((response: any) => {
      if (response && !response.errorsExistFlag) {
        this.machines = response.items || [];
      }
    });
  }

  applyFilter() {
    const term = this.searchValueEv.trim().toLowerCase();
    this.filteredRules = this.eventRules.filter(r =>
      (this.statusFilter === 'all' || (this.statusFilter === 'on') === !!r.is_enabled) &&
      (!term || r.name?.toLowerCase().includes(term) || this.describeConditions(r).toLowerCase().includes(term)));
  }

  startSubscription() {
    if (this.wsSub) {
      this.wsSub.unsubscribe();
      this.wsSub = null;
    }

    this.websocket.SuscribeById(
      { organization_id: this.organizationSelected.OrganizationId },
      'events',
      (response) => {
        if (response.action === 'triggered') {
          this.alerts.Warning(`Evento disparado: ${response.event_name}`);
          if (this.tab === 'history') this.loadHistory();
        } else if (response.action === 'resolved') {
          this.alerts.Success(`Evento resuelto: ${response.event_name}`);
          if (this.tab === 'history') this.loadHistory();
        } else if (['new', 'update', 'delete'].includes(response.action)) {
          this.GetEventRules();
        }
      }
    ).then((sub) => {
      this.wsSub = sub;
    }).catch(err => console.log(err));
  }

  getSensorsForMachine(machineId: number | null | undefined): any[] {
    if (!machineId) return [];
    return this.machines.find(m => m.machine_id === machineId)?.sensors || [];
  }

  onConditionMachineChange(condition: EventCondition) {
    condition.sensor_id = null;
  }

  ShowNewRule() {
    this.editingRule = null;
    this.formModel = {
      organization_id: this.organizationSelected.OrganizationId,
      name: '',
      description: '',
      severity: 'warning',
      logical_operator: 'AND',
      is_enabled: true,
      actions: emptyActions()
    };
    this.formGroups = [emptyGroup()];
    this.isEditModalOpen = true;
  }

  async EditRule(rule: EventRule) {
    this.editingRule = rule;

    const response: any = await this.apiService.GetRequestRender(`events/rules/${rule.event_id}`);
    if (response?.errorsExistFlag) {
      this.alerts.Error(response.message);
      return;
    }
    const fullRule = response.items;

    this.formModel = {
      event_id: fullRule.event_id,
      organization_id: fullRule.organization_id,
      name: fullRule.name,
      description: fullRule.description,
      severity: fullRule.severity,
      logical_operator: fullRule.logical_operator,
      is_enabled: fullRule.is_enabled,
      actions: fullRule.actions?.sendEmail !== undefined ? fullRule.actions : emptyActions()
    };
    this.formGroups = groupsFromConditions(fullRule.conditions.map((c: any) => ({
      ...c,
      threshold: c.threshold !== null ? Number(c.threshold) : null
    })));
    this.isEditModalOpen = true;
  }

  addGroup() {
    this.formGroups.push(emptyGroup());
  }
  removeGroup(groupIndex: number) {
    this.formGroups.splice(groupIndex, 1);
    if (this.formGroups.length === 0) this.formGroups.push(emptyGroup());
  }
  addConditionToGroup(group: ConditionGroup) {
    group.conditions.push(emptyCondition());
  }
  removeCondition(group: ConditionGroup, conditionIndex: number) {
    group.conditions.splice(conditionIndex, 1);
    if (group.conditions.length === 0) group.conditions.push(emptyCondition());
  }

  isFormValid(): boolean {
    if (!this.formModel.name?.trim()) return false;
    const conditions = conditionsFromGroups(this.formGroups);
    return conditions.every(c => c.sensor_id && c.operator && c.threshold !== null && c.threshold !== undefined);
  }

  async SaveRule() {
    if (!this.isFormValid()) {
      this.alerts.Info('Falta el nombre o alguna condición (sensor y valor)');
      return;
    }
    if (this.saving) return;
    this.saving = true;

    const payload = {
      ...this.formModel,
      conditions: conditionsFromGroups(this.formGroups),
      created_by: this.userData?.UserId || null
    };

    const request = this.editingRule
      ? this.apiService.PutRequestRender(`events/rules/${this.editingRule.event_id}`, payload)
      : this.apiService.PostRequestRender('events/rules', payload);

    const response: any = await request;
    this.saving = false;
    if (response && !response.errorsExistFlag) {
      this.alerts.Success(this.editingRule ? 'Evento guardado' : 'Evento creado');
      this.isEditModalOpen = false;
      this.GetEventRules();
    } else {
      this.alerts.Error(response?.message);
    }
  }

  async ToggleRule(rule: EventRule, event?: Event) {
    event?.stopPropagation();
    const result: any = await this.apiService.PatchRequestRender(`events/rules/${rule.event_id}/status`, { is_enabled: !rule.is_enabled });

    if (result && !result.errorsExistFlag) {
      rule.is_enabled = !rule.is_enabled;
      this.alerts.Success(rule.is_enabled ? 'Evento activado' : 'Evento en pausa');
    } else {
      this.alerts.Error(result?.message);
    }
  }

  async DuplicateRule(rule: EventRule, event?: Event) {
    event?.stopPropagation();
    const response: any = await this.apiService.PostRequestRender(`events/rules/${rule.event_id}/duplicate`, {});
    if (response && !response.errorsExistFlag) {
      this.alerts.Success('Evento duplicado');
      this.GetEventRules();
    } else {
      this.alerts.Error(response?.message);
    }
  }

  async DeleteRule(rule: EventRule, event?: Event) {
    event?.stopPropagation();
    if (await this.alerts.ShowAlert(`¿Eliminar "${rule.name}"?`, 'Eventos', 'Atrás', 'Eliminar')) {
      const response: any = await this.apiService.DeleteRequestRender(`events/rules/${rule.event_id}`);
      if (response && !response.errorsExistFlag) {
        this.alerts.Success('Evento eliminado');
        this.isEditModalOpen = false;
        this.GetEventRules();
      } else {
        this.alerts.Error(response?.message);
      }
    }
  }

  /** La condición en palabras: "Temperatura (Horno) mayor que 80 por 5 min". */
  describeConditions(rule: EventRule): string {
    return ruleText(rule);
  }

  severityColor(severity: string): string {
    return severity === 'critical' ? 'danger' : severity === 'warning' ? 'warning' : 'secondary';
  }
  severityIcon(severity: string): string {
    return severity === 'critical' ? 'alert-circle-outline' : severity === 'warning' ? 'warning-outline' : 'information-circle-outline';
  }
  severityLabel(severity: string): string {
    return this.severityOptions.find(o => o.value === severity)?.label || severity;
  }

  /** Unidad del sensor elegido (para mostrarla junto al valor). */
  sensorUnit(c: EventCondition): string {
    const s = this.getSensorsForMachine(c.machine_id).find((x: any) => x.sensor_id === c.sensor_id);
    return s?.uom || s?.unit || '';
  }

  /** Duración de un evento del historial: "12 min", "3 h 5 min" o "Activo". */
  duration(h: any): string {
    if (!h?.activated_at) return '';
    const end = h.resolved_at ? new Date(h.resolved_at).getTime() : Date.now();
    const min = Math.max(0, Math.round((end - new Date(h.activated_at).getTime()) / 60000));
    if (min < 1) return '< 1 min';
    if (min < 60) return `${min} min`;
    const hrs = Math.floor(min / 60);
    return hrs < 24 ? `${hrs} h ${min % 60} min` : `${Math.floor(hrs / 24)} d ${hrs % 24} h`;
  }

  trackRule = (_: number, r: EventRule) => r.event_id;

  protected readonly ToggleMenu = ToggleMenu;
}
