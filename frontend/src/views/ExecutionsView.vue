<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useAuthStore } from '../stores/auth'
import { uploadLog } from '../services/logsApi'

import {
  fetchExecutions,
  type TestExecution,
  type ExecutionFilters,
  type ExecutionResult,
} from '../services/logsApi'

import { fetchDashboardNodes } from '../services/dashboardApi'

const PAGE_SIZE = 10

const authStore = useAuthStore()

const selectedLog = ref<File | null>(null)
const logFileInput = ref<HTMLInputElement | null>(null)

const uploading = ref(false)
const uploadError = ref('')
const uploadSuccess = ref('')

const executions = ref<TestExecution[]>([])
const page = ref(1)
const total = ref(0)

const loading = ref(false)
const errorMessage = ref('')

const selectedNodeName = ref('')
const availableNodeNames = ref<string[]>([])
const selectedResult = ref<ExecutionResult | ''>('')

const appliedFilters = ref<ExecutionFilters>({})

function applyFilters() {
  if (loading.value) return

  appliedFilters.value = {
    nodeName: selectedNodeName.value.trim() || undefined,
    result: selectedResult.value || undefined,
  }

  void loadExecutions(1)
}

function clearFilters() {
  if (loading.value) return

  selectedNodeName.value = ''
  selectedResult.value = ''

  applyFilters()
}

const dateFormatter = new Intl.DateTimeFormat('es-MX', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

function formatDate(value: string): string {
  return dateFormatter.format(new Date(value))
}

function formatDuration(value: number | null): string {
  return value === null ? '—' : `${value.toFixed(2)} s`
}

async function loadExecutions(targetPage = page.value) {
  if (loading.value) return

  loading.value = true
  errorMessage.value = ''

  try {
    const response = await fetchExecutions(targetPage, PAGE_SIZE, appliedFilters.value)

    executions.value = response.items
    page.value = response.page
    total.value = response.total
  } catch (error) {
    executions.value = []
    errorMessage.value =
      error instanceof Error ? error.message : 'No fue posible cargar las ejecuciones'
  } finally {
    loading.value = false
  }
}

function previousPage() {
  if (page.value <= 1 || loading.value) return
  void loadExecutions(page.value - 1)
}

function nextPage() {
  if (page.value * PAGE_SIZE >= total.value || loading.value) return
  void loadExecutions(page.value + 1)
}

async function loadAvailableNodes() {
  const names: string[] = []
  let currentPage = 1

  try {
    while (true) {
      const response = await fetchDashboardNodes(currentPage, 100)

      names.push(...response.items.map((node) => node.node_name))

      if (currentPage * 100 >= response.total_nodes || response.items.length === 0) {
        break
      }

      currentPage++
    }

    availableNodeNames.value = [...new Set(names)].sort()
  } catch (error) {
    console.error('Error al cargar servidores:', error)
    availableNodeNames.value = []
  }
}

function handleFileChange(event: Event) {
  const input = event.target as HTMLInputElement

  selectedLog.value = input.files?.[0] ?? null
  uploadError.value = ''
  uploadSuccess.value = ''
}

async function handleUpload() {
  if (uploading.value) return

  if (!selectedLog.value) {
    uploadError.value = 'Selecciona un archivo para subir'
    return
  }

  uploading.value = true
  uploadError.value = ''
  uploadSuccess.value = ''

  try {
    const response = await uploadLog(selectedLog.value)

    uploadSuccess.value =
      `Archivo ${response.filename} registrado correctamente. ` +
      `Nodo: ${response.node_name}. ` +
      `Resultado: ${response.result}.`

    selectedLog.value = null

    if (logFileInput.value) {
      logFileInput.value.value = ''
    }

    // Mostrar el historial completo, incluida la nueva ejecución.
    selectedNodeName.value = ''
    selectedResult.value = ''
    appliedFilters.value = {}

    await loadExecutions(1)
    await loadAvailableNodes()
  } catch (error) {
    uploadError.value = error instanceof Error ? error.message : 'No fue posible subir el archivo'
  } finally {
    uploading.value = false
  }
}

onMounted(() => {
  void loadAvailableNodes()
  void loadExecutions()
})
</script>

<template>
  <main class="executions-page">
    <div class="executions-container">
      <header class="page-header">
        <div>
          <h1>Gestión de ejecuciones</h1>
          <p>Consulta resultados, filtra ejecuciones y administra los archivos de pruebas.</p>
        </div>

        <RouterLink to="/dashboard" class="back-link"> Volver al dashboard </RouterLink>
      </header>

      <section
        id="upload"
        v-if="authStore.userRole === 'ADMIN' || authStore.userRole === 'ENGINEER'"
        class="upload-panel"
      >
        <h2>Cargar archivo de pruebas</h2>

        <p>Selecciona un archivo de resultados compatible con STAD. Tamaño máximo: 20 MB.</p>

        <form class="upload-form" @submit.prevent="handleUpload">
          <label for="upload-log-file"> Archivo .log o .txt </label>

          <input
            id="upload-log-file"
            ref="logFileInput"
            type="file"
            accept=".log,.txt,text/plain"
            :disabled="uploading"
            @change="handleFileChange"
          />

          <button type="submit" :disabled="uploading || !selectedLog">
            {{ uploading ? 'Subiendo archivo...' : 'Subir log a STAD' }}
          </button>
        </form>

        <p v-if="uploadError" class="error-message" role="alert">
          {{ uploadError }}
        </p>

        <p v-if="uploadSuccess" class="upload-success" role="status">
          {{ uploadSuccess }}
        </p>
      </section>

      <section class="filters-panel">
        <h2>Filtrar ejecuciones</h2>

        <div class="filters-grid">
          <div class="filter-field">
            <label for="filter-node">Servidor / Nodo</label>

            <select id="filter-node" v-model="selectedNodeName">
              <option value="">Todos los servidores</option>

              <option v-for="nodeName in availableNodeNames" :key="nodeName" :value="nodeName">
                {{ nodeName }}
              </option>
            </select>
          </div>

          <div class="filter-field">
            <label for="filter-result">Resultado</label>

            <select id="filter-result" v-model="selectedResult">
              <option value="">Todos los resultados</option>
              <option value="PASS">PASS</option>
              <option value="FAIL">FAIL</option>
              <option value="ERROR">ERROR</option>
              <option value="INCOMPLETE">INCOMPLETE</option>
            </select>
          </div>
        </div>

        <div class="filter-actions">
          <button type="button" :disabled="loading" @click="applyFilters">Aplicar filtros</button>

          <button type="button" class="clear-button" :disabled="loading" @click="clearFilters">
            Limpiar filtros
          </button>
        </div>

        <p class="applied-filters" role="status">
          ✓ Filtros aplicados:
          <strong>
            {{ appliedFilters.nodeName || 'Todos los servidores' }}
          </strong>
          ·
          <strong>
            {{ appliedFilters.result || 'Todos los resultados' }}
          </strong>
        </p>
      </section>

      <section class="executions-panel">
        <div class="section-heading">
          <div>
            <h2>Ejecuciones registradas</h2>
            <p>Resultados obtenidos desde FastAPI.</p>
          </div>

          <button type="button" :disabled="loading" @click="loadExecutions()">
            {{ loading ? 'Actualizando...' : 'Actualizar' }}
          </button>
        </div>

        <p v-if="errorMessage" class="error-message" role="alert">
          {{ errorMessage }}
        </p>

        <p v-if="loading" role="status">Cargando ejecuciones...</p>

        <div class="table-wrapper">
          <table class="executions-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Servidor / Nodo</th>
                <th>Archivo</th>
                <th>Resultado</th>
                <th>Inicio</th>
                <th>Duración</th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="execution in executions" :key="execution.id">
                <td>{{ execution.id }}</td>

                <td>
                  <strong>{{ execution.node_name }}</strong>
                </td>

                <td>{{ execution.filename }}</td>

                <td>
                  <span class="result-badge" :class="`result-${execution.result.toLowerCase()}`">
                    {{ execution.result }}
                  </span>
                </td>

                <td>{{ formatDate(execution.started_at) }}</td>

                <td>
                  {{ formatDuration(execution.duration_seconds) }}
                </td>
              </tr>

              <tr v-if="executions.length === 0 && !loading">
                <td colspan="6" class="empty-message">No hay ejecuciones registradas.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <footer class="pagination">
          <span>Total de ejecuciones: {{ total }}</span>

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
.executions-page {
  min-height: 100vh;
  padding: 32px 24px;
  background: #f1f5f9;
  color: #1e293b;
}

.executions-container {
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

.executions-panel {
  padding: 24px;
  border-radius: 14px;
  background: white;
  box-shadow: 0 4px 20px #0000000a;
}

.section-heading {
  margin-bottom: 24px;
}

button {
  width: auto;
  padding: 10px 16px;
  border: 0;
  border-radius: 8px;
  background: #116c88;
  color: white;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.table-wrapper {
  overflow-x: auto;
}

.executions-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.executions-table th,
.executions-table td {
  padding: 14px 12px;
  text-align: left;
  border-bottom: 1px solid #e2e8f0;
  white-space: nowrap;
}

.executions-table th {
  background: #f8fafc;
  color: #475569;
}

.result-badge {
  display: inline-block;
  padding: 6px 10px;
  border-radius: 16px;
  font-size: 12px;
  font-weight: 700;
}

.result-pass {
  background: #dcfce7;
  color: #166534;
}

.result-fail {
  background: #fee2e2;
  color: #991b1b;
}

.result-error {
  background: #ffedd5;
  color: #9a3412;
}

.result-incomplete {
  background: #ede9fe;
  color: #6d28d9;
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

.empty-message {
  padding: 30px !important;
  text-align: center !important;
  color: #64748b;
}

.error-message {
  padding: 12px;
  margin-bottom: 20px;
  border-radius: 8px;
  background: #fef2f2;
  color: #b91c1c;
}

@media (max-width: 650px) {
  .executions-page {
    padding: 18px 12px;
  }

  .executions-panel {
    padding: 16px;
  }

  .pagination-actions {
    flex-wrap: wrap;
  }
}

/* Filtros del historial */

.filters-panel {
  margin-bottom: 24px;
  padding: 24px;
  border-radius: 14px;
  background: white;
  box-shadow: 0 4px 20px #0000000a;
}

.filters-panel h2 {
  margin: 0 0 20px;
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

.filter-field input,
.filter-field select {
  width: 100%;
  box-sizing: border-box;
  padding: 12px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  background: white;
  color: #1e293b;
  font: inherit;
}

.filter-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 20px;
}

.clear-button {
  background: #e2e8f0;
  color: #334155;
}

.applied-filters {
  margin: 20px 0 0;
  font-size: 13px;
  color: #047857;
}

.applied-filters strong {
  display: inline-block;
  margin: 3px;
  padding: 6px 10px;
  border-radius: 16px;
  background: #f1f5f9;
  color: #334155;
}

@media (max-width: 650px) {
  .filters-panel {
    padding: 16px;
  }

  .filters-grid {
    grid-template-columns: 1fr;
  }
}

.upload-panel {
  margin-bottom: 24px;
  padding: 24px;
  border-radius: 14px;
  background: white;
  box-shadow: 0 4px 20px #0000000a;
}

.upload-panel h2 {
  margin: 0 0 8px;
}

.upload-panel > p {
  color: #64748b;
}

.upload-form {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  margin-top: 20px;
}

.upload-form label {
  font-weight: 600;
}

.upload-form input {
  max-width: 100%;
  padding: 12px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
}

.upload-form button {
  margin-top: 8px;
}

.upload-success {
  margin-top: 20px;
  padding: 12px;
  border-radius: 8px;
  background: #dcfce7;
  color: #166534 !important;
}

@media (max-width: 650px) {
  .upload-panel {
    padding: 16px;
  }
}
</style>
