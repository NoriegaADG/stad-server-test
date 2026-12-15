<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { fetchAuditLogs, type AuditLog, type AuditFilters } from '../services/auditApi'

const PAGE_SIZE = 10

const auditLogs = ref<AuditLog[]>([])
const page = ref(1)
const total = ref(0)

const loading = ref(false)
const errorMessage = ref('')

const selectedAction = ref('')
const selectedUserId = ref('')

const appliedFilters = ref<AuditFilters>({})
const expandedId = ref<number | null>(null)

const dateFormatter = new Intl.DateTimeFormat('es-MX', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

function formatDate(value: string): string {
  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? 'Fecha no disponible' : dateFormatter.format(date)
}

function formatDetails(details: Record<string, unknown>): string {
  return JSON.stringify(details, null, 2)
}

async function loadAuditLogs(targetPage = page.value) {
  if (loading.value) return

  loading.value = true
  errorMessage.value = ''
  expandedId.value = null

  try {
    const response = await fetchAuditLogs(targetPage, PAGE_SIZE, appliedFilters.value)

    auditLogs.value = response.items
    page.value = response.page
    total.value = response.total
  } catch (error) {
    auditLogs.value = []
    total.value = 0

    errorMessage.value =
      error instanceof Error ? error.message : 'No fue posible cargar los registros de auditoría'
  } finally {
    loading.value = false
  }
}

function applyFilters() {
  if (loading.value) return

  const userId = selectedUserId.value.trim()

  if (userId && (!/^[1-9]\d*$/.test(userId) || !Number.isSafeInteger(Number(userId)))) {
    errorMessage.value = 'Ingresa un ID de usuario válido'
    return
  }

  appliedFilters.value = {
    action: selectedAction.value.trim() || undefined,
    userId: userId ? Number(userId) : undefined,
  }

  void loadAuditLogs(1)
}

function clearFilters() {
  if (loading.value) return

  selectedAction.value = ''
  selectedUserId.value = ''
  appliedFilters.value = {}

  void loadAuditLogs(1)
}

function previousPage() {
  if (loading.value || page.value <= 1) return

  void loadAuditLogs(page.value - 1)
}

function nextPage() {
  if (loading.value || page.value * PAGE_SIZE >= total.value) {
    return
  }

  void loadAuditLogs(page.value + 1)
}

function toggleDetails(id: number) {
  expandedId.value = expandedId.value === id ? null : id
}

onMounted(() => {
  void loadAuditLogs()
})
</script>

<template>
  <main class="audit-page">
    <div class="audit-container">
      <header class="page-header">
        <div>
          <h1>Auditoría del sistema</h1>
          <p>Consulta los eventos y acciones registrados en STAD.</p>
        </div>

        <RouterLink to="/dashboard" class="back-link"> Volver al dashboard </RouterLink>
      </header>

      <section class="panel">
        <h2>Filtrar eventos</h2>

        <form class="filters-grid" @submit.prevent="applyFilters">
          <div class="filter-field">
            <label for="audit-action">Acción</label>

            <input
              id="audit-action"
              v-model="selectedAction"
              type="text"
              maxlength="50"
              placeholder="Ejemplo: LOG_UPLOADED"
            />
          </div>

          <div class="filter-field">
            <label for="audit-user-id">ID de usuario</label>

            <input
              id="audit-user-id"
              v-model="selectedUserId"
              type="number"
              min="1"
              step="1"
              placeholder="Todos los usuarios"
            />
          </div>

          <div class="filter-actions">
            <button type="submit" :disabled="loading">Aplicar filtros</button>

            <button
              type="button"
              class="secondary-button"
              :disabled="loading"
              @click="clearFilters"
            >
              Limpiar
            </button>
          </div>
        </form>

        <p class="applied-filters">
          Filtros:
          <strong>{{ appliedFilters.action || 'Todas las acciones' }}</strong>
          ·
          <strong>
            {{ appliedFilters.userId ?? 'Todos los usuarios' }}
          </strong>
        </p>
      </section>

      <section class="panel">
        <div class="section-heading">
          <div>
            <h2>Eventos registrados</h2>
            <p>Información obtenida desde FastAPI.</p>
          </div>

          <button type="button" :disabled="loading" @click="loadAuditLogs()">
            {{ loading ? 'Actualizando...' : 'Actualizar' }}
          </button>
        </div>

        <p v-if="errorMessage" class="error-message" role="alert">
          {{ errorMessage }}
        </p>

        <p v-if="loading" role="status">Cargando eventos de auditoría...</p>

        <div class="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Fecha</th>
                <th>Usuario</th>
                <th>Acción</th>
                <th>Entidad</th>
                <th>IP</th>
                <th>Detalles</th>
              </tr>
            </thead>

            <tbody>
              <template v-for="log in auditLogs" :key="log.id">
                <tr>
                  <td>{{ log.id }}</td>

                  <td>{{ formatDate(log.created_at) }}</td>

                  <td>{{ log.user_id ?? 'Sistema' }}</td>

                  <td>
                    <span class="action-badge">
                      {{ log.action }}
                    </span>
                  </td>

                  <td>
                    {{ log.entity_type || '—' }}
                    <span v-if="log.entity_id"> #{{ log.entity_id }} </span>
                  </td>

                  <td>{{ log.ip_address || '—' }}</td>

                  <td>
                    <button
                      type="button"
                      class="secondary-button details-button"
                      :aria-expanded="expandedId === log.id"
                      @click="toggleDetails(log.id)"
                    >
                      {{ expandedId === log.id ? 'Ocultar' : 'Ver detalles' }}
                    </button>
                  </td>
                </tr>

                <tr v-if="expandedId === log.id">
                  <td colspan="7" class="details-cell">
                    <strong>Detalles del evento #{{ log.id }}</strong>

                    <pre>{{ formatDetails(log.details) }}</pre>
                  </td>
                </tr>
              </template>

              <tr v-if="auditLogs.length === 0 && !loading">
                <td colspan="7" class="empty-message">No hay eventos de auditoría para mostrar.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <footer class="pagination">
          <span>Total de eventos: {{ total }}</span>

          <div class="pagination-actions">
            <button type="button" :disabled="loading || page <= 1" @click="previousPage">
              Anterior
            </button>

            <span>Página {{ page }}</span>

            <button
              type="button"
              :disabled="loading || page * PAGE_SIZE >= total"
              @click="nextPage"
            >
              Siguiente
            </button>
          </div>
        </footer>
      </section>
    </div>
  </main>
</template>

<style scoped>
.audit-page {
  min-height: 100vh;
  padding: 32px 24px;
  background: #f1f5f9;
  color: #1e293b;
}

.audit-container {
  max-width: 1250px;
  margin: 0 auto;
}

.page-header,
.section-heading,
.pagination {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
}

.page-header {
  margin-bottom: 28px;
}

.page-header h1,
.section-heading h2 {
  margin: 0 0 8px;
}

.page-header p,
.section-heading p {
  margin: 0;
  color: #64748b;
}

.back-link {
  padding: 12px 16px;
  border: 1px solid #116c88;
  border-radius: 8px;
  color: #116c88;
  text-decoration: none;
  font-weight: 600;
}

.panel {
  margin-bottom: 24px;
  padding: 24px;
  border-radius: 14px;
  background: white;
  box-shadow: 0 4px 20px #0000000a;
}

.panel h2 {
  margin-top: 0;
}

.filters-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.filter-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.filter-field label {
  font-weight: 600;
}

.filter-field input {
  padding: 12px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font: inherit;
}

.filter-actions {
  grid-column: 1 / -1;
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

button {
  padding: 10px 16px;
  border: 0;
  border-radius: 8px;
  background: #116c88;
  color: white;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  width: auto;
}

button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.secondary-button {
  background: #e2e8f0;
  color: #334155;
}

.applied-filters {
  margin-bottom: 0;
  font-size: 13px;
  color: #64748b;
}

.applied-filters strong {
  margin-left: 8px;
  color: #334155;
}

.section-heading {
  margin-bottom: 20px;
}

.section-heading p {
  color: #64748b;
}

.table-wrapper {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

th,
td {
  padding: 14px 12px;
  text-align: left;
  border-bottom: 1px solid #e2e8f0;
  white-space: nowrap;
}

th {
  background: #f8fafc;
  color: #475569;
}

.action-badge {
  display: inline-block;
  padding: 6px 10px;
  border-radius: 16px;
  background: #e0f2fe;
  color: #075985;
  font-size: 12px;
  font-weight: 700;
}

.details-button {
  font-size: 13px;
}

.details-cell {
  background: #f8fafc;
  white-space: normal;
}

.details-cell pre {
  overflow-x: auto;
  padding: 16px;
  border-radius: 8px;
  background: #e2e8f0;
  font-size: 12px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.empty-message {
  padding: 30px;
  text-align: center;
  color: #64748b;
}

.error-message {
  padding: 12px;
  margin-bottom: 20px;
  border-radius: 8px;
  background: #fef2f2;
  color: #b91c1c;
}

.pagination {
  margin-top: 20px;
  color: #475569;
}

.pagination-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

@media (max-width: 650px) {
  .audit-page {
    padding: 18px 12px;
  }

  .panel {
    padding: 16px;
  }

  .filters-grid {
    grid-template-columns: 1fr;
  }

  .pagination-actions {
    flex-wrap: wrap;
  }
}
</style>
