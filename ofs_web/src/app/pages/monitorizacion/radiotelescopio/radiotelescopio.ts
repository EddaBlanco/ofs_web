import { Component, OnInit, AfterViewInit, OnDestroy, ElementRef, ViewChild } from '@angular/core';
import { CommonModule, NgFor, NgIf } from '@angular/common';
import { Subscription } from 'rxjs';
import { ObservacionService } from '../../../services/observacion';
import { Observacion } from '../../../models/observacion';
import { AnimacionRadiotelescopio } from './animacion-radiotelescopio/animacion-radiotelescopio';

@Component({
  selector: 'app-radiotelescopio',
  standalone: true,
  imports: [CommonModule, NgFor, NgIf, AnimacionRadiotelescopio],
  templateUrl: './radiotelescopio.html',
  styleUrls: ['./radiotelescopio.scss']
})
export class Radiotelescopio implements OnInit, AfterViewInit, OnDestroy {
  
  //elemento canvas para dibujar el espectro
  @ViewChild('espectroCanvas') espectroCanvas!: ElementRef<HTMLCanvasElement>;
  
  // Lista de observaciones
  observaciones: Observacion[] = [];
  observacionesFiltradas: Observacion[] = [];
  observacionSeleccionada: Observacion | null = null;
  
  // Datos del espectro
  datosEspectro: Array<{ frecuencia: number; intensidad: number }> = [];
  private espectroBounds = { minX: 0, maxX: 1, minY: 0, maxY: 1, rangeX: 1, rangeY: 1 };
  private rafDrawId: number | null = null;
  picoInfo: { frecuencia: number; intensidad: number } | null = null;
  hoverInfo: { frecuencia: number; intensidad: number } | null = null;
  puntoSeleccionado: { frecuencia: number; intensidad: number } | null = null;
  
  // Estados de UI
  cargandoLista: boolean = false;
  cargandoCsv: boolean = false;
  csvDisponible: boolean = false;
  private csvSubscription?: Subscription;
  busqueda: string = '';
  ordenAscendente: boolean = true;
  tipoOrden: 'fecha' | 'localizacion' | 'pico' = 'fecha';
  //skyLat: number = 40.4168;
  //skyLon: number = -3.7038;

  // Repositorios del proyecto (Apéndice B del TFG)
  recursos: Array<{ titulo: string; descripcion: string; url: string }> = [
    {
      titulo: 'Espectrómetro GNU Radio',
      descripcion: 'Código de GNU Radio utilizado para las observaciones.',
      url: 'https://github.com/EddaBlanco/espectrometro.git'
    },
    {
      titulo: 'Procesador de gráficas',
      descripcion: 'Automatización de las gráficas y datos de las observaciones.',
      url: 'https://github.com/EddaBlanco/Procesador-graficas.git'
    },
    {
      titulo: 'Gráficas de la antena',
      descripcion: 'Código para la realización de las gráficas de la antena.',
      url: 'https://github.com/EddaBlanco/antena.git'
    },
    {
      titulo: 'DSPIRA (gr-radio_astro)',
      descripcion: 'Proyecto de GNU Radio en el que se basa el espectrómetro.',
      url: 'https://github.com/WVURAIL/gr-radio_astro.git'
    }
  ];

  
  constructor(private obsService: ObservacionService) {}
  //Cargo las observaciones del servicio
  ngOnInit() {
    this.cargarObservaciones();
  }
  
  ngAfterViewInit() {
    // Si ya hay una observación seleccionada, dibuja su espectro en cuanto
    // el canvas está disponible.
    if (this.observacionSeleccionada && this.datosEspectro.length > 0) {
      this.dibujarGrafico();
    }
  }
  /*
  getFechaObservacion(obs: Observacion): Date {
    const horaNormalizada = obs.hora.replace(/\./g, ':');
    const fechaIso = `${obs.fecha}T${horaNormalizada}`;
    const fecha = new Date(fechaIso);
    return isNaN(fecha.getTime()) ? new Date(`${obs.fecha} ${horaNormalizada}`) : fecha;
  }
  */
  // ==================== CARGA DE DATOS ====================
  
  cargarObservaciones() {
    console.log('[Radiotelescopio] iniciar carga de observaciones');
    this.cargandoLista = true;
    this.obsService.listarObservaciones().subscribe({
      next: (items) => {
        console.log('[Radiotelescopio] observaciones recibidas:', items.length, items);
        this.observaciones = items;
        this.filtrarYOrdenar();
        console.log('[Radiotelescopio] observaciones filtradas:', this.observacionesFiltradas.length);
        this.cargandoLista = false;

        // Selecciona automáticamente la primera observación para que el
        // gráfico siempre muestre datos al abrir la página.
        if (!this.observacionSeleccionada && this.observacionesFiltradas.length > 0) {
          this.seleccionarObservacion(this.observacionesFiltradas[0]);
        }
      },
      error: (err) => {
        console.error('Error cargando observaciones:', err);
        this.cargandoLista = false;
      }
    });
  }
  
  // ==================== FILTRADO Y ORDENACIÓN ====================
  
  filtrarYOrdenar() {
    // Filtrar por búsqueda
    let filtradas = [...this.observaciones];
    
    if (this.busqueda.trim()) {
      const term = this.busqueda.toLowerCase();
      filtradas = filtradas.filter(obs => 
        obs.localizacion?.toLowerCase().includes(term) ||
        obs.fecha?.includes(term) ||
        obs.archivo_nombre?.toLowerCase().includes(term)
      );
    }
    
    // Ordenar
    filtradas.sort((a, b) => {
      let comparison = 0;
      switch (this.tipoOrden) {
        case 'fecha':
          comparison = new Date(b.fecha).getTime() - new Date(a.fecha).getTime();
          break;
        case 'localizacion':
          comparison = (a.localizacion || '').localeCompare(b.localizacion || '');
          break;
        case 'pico':
          comparison = (b.pico_frecuencia || 0) - (a.pico_frecuencia || 0);
          break;
      }
      return this.ordenAscendente ? comparison : -comparison;
    });
    
    this.observacionesFiltradas = filtradas;
  }
  
  onBuscar() {
    this.filtrarYOrdenar();
  }
  
  cambiarOrden(tipo: 'fecha' | 'localizacion' | 'pico') {
    if (this.tipoOrden === tipo) {
      this.ordenAscendente = !this.ordenAscendente;
    } else {
      this.tipoOrden = tipo;
      this.ordenAscendente = true;
    }
    this.filtrarYOrdenar();
  }
  
  // ==================== SELECCIÓN DE OBSERVACIÓN ====================
  
  seleccionarObservacion(obs: Observacion) {
    if (this.observacionSeleccionada?.id === obs.id) return;

    this.csvSubscription?.unsubscribe();
    this.cargandoCsv = true;
    this.csvDisponible = false;
    this.observacionSeleccionada = obs;
    this.hoverInfo = null;
    this.picoInfo = null;
    this.puntoSeleccionado = null;
    this.datosEspectro = [];
    if (this.espectroCanvas?.nativeElement) {
      this.dibujarGrafico();
    }

    this.csvSubscription = this.obsService.obtenerCsv(obs).subscribe({
      next: (fullObs) => {
        this.observacionSeleccionada = fullObs;
        this.cargandoCsv = false;
        this.csvDisponible = !!(fullObs.csv_data || fullObs.csv_url);
        if (fullObs.csv_data) {
          const csvData = fullObs.csv_data;
          setTimeout(() => this.procesarCSV(csvData), 0);
        }
      },
      error: (err) => {
        console.error('Error cargando CSV:', err);
        this.cargandoCsv = false;
        // Aún así marcamos disponible si hay URL directa
        this.csvDisponible = !!obs.csv_url;
      }
    });
  }
  
  // ==================== PROCESAMIENTO DE CSV ====================
  
  procesarCSV(csvContent: string) {
    // Parsear CSV
    const lines = csvContent.trim().split('\n');
    const step = Math.max(1, Math.floor(lines.length / 800));
    const datosTemp: Array<{ frecuencia: number; intensidad: number }> = [];
    
    for (let i = 0; i < lines.length; i += step) {
      const [freqStr, intStr] = lines[i].split(',');
      if (freqStr && intStr) {
        datosTemp.push({
          frecuencia: parseFloat(freqStr), 
          intensidad: parseFloat(intStr)
        });
      }
    }
    
    this.datosEspectro = datosTemp;
    this.calcularLimitesEspectro(datosTemp);
    
    // Encontrar pico
    this.picoInfo = this.encontrarPico(datosTemp);
    
    // Actualizar la observación con los datos del pico
    if (this.picoInfo && this.observacionSeleccionada) {
      this.observacionSeleccionada.pico_frecuencia = this.picoInfo.frecuencia;
      this.observacionSeleccionada.pico_intensidad = this.picoInfo.intensidad;
      // Opcional: guardar automáticamente
      // this.obsService.actualizarObservacion(this.observacionSeleccionada).subscribe();
    }
    
    // Dibujar gráfica
    setTimeout(() => this.dibujarGrafico(), 50);
  }
  
  encontrarPico(datos: Array<{ frecuencia: number; intensidad: number }>): { frecuencia: number; intensidad: number } {
    let maxIntensidad = 0;
    let freqMax = 0;
    
    for (const punto of datos) {
      if (punto.intensidad > maxIntensidad) {
        maxIntensidad = punto.intensidad;
        freqMax = punto.frecuencia;
      }
    }
    
    return { frecuencia: freqMax, intensidad: maxIntensidad };
  }
  
  private calcularLimitesEspectro(datos: Array<{ frecuencia: number; intensidad: number }>) {
    if (datos.length === 0) {
      this.espectroBounds = { minX: 0, maxX: 1, minY: 0, maxY: 1, rangeX: 1, rangeY: 1 };
      return;
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let maxInt = -Infinity;

    for (const p of datos) {
      if (p.frecuencia < minX) minX = p.frecuencia;
      if (p.frecuencia > maxX) maxX = p.frecuencia;
      if (p.intensidad > maxInt) maxInt = p.intensidad;
    }

    const minY = 0;
    const maxY = maxInt * 1.1;
    this.espectroBounds = {
      minX,
      maxX,
      minY,
      maxY,
      rangeX: maxX - minX || 1,
      rangeY: maxY - minY || 1
    };
  }

  private programarDibujo() {
    if (this.rafDrawId !== null) return;
    this.rafDrawId = requestAnimationFrame(() => {
      this.rafDrawId = null;
      this.dibujarGrafico();
    });
  }

  // ==================== GRÁFICA ====================
  
  dibujarGrafico() {
    const canvas = this.espectroCanvas?.nativeElement;
    if (!canvas || this.datosEspectro.length === 0) return;
    
    // Ajustar tamaño del canvas con devicePixelRatio para mejor nitidez
    const container = canvas.parentElement;
    const dpr = window.devicePixelRatio || 1;
    if (container) {
      canvas.width = (container.clientWidth - 32) * dpr;
      canvas.height = 400 * dpr;
      canvas.style.width = (container.clientWidth - 32) + 'px';
      canvas.style.height = 400 + 'px';
    }
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Resetear transformación antes de volver a dibujar
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    
    // Aplicar escala al contexto para compensar devicePixelRatio
    ctx.scale(dpr, dpr);
    
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    ctx.clearRect(0, 0, width, height);
    
    // Márgenes
    const padding = { top: 30, right: 50, bottom: 50, left: 60 };
    const plotWidth = width - padding.left - padding.right;
    const plotHeight = height - padding.top - padding.bottom;
    
    const { minX, minY, maxY, rangeX, rangeY } = this.espectroBounds;
    
    // Fondo
    ctx.fillStyle = '#0a0a0f';
    ctx.fillRect(0, 0, width, height);
    
    // Grid horizontal
    ctx.strokeStyle = '#2a2a3a';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 5; i++) {
      const y = padding.top + (i / 5) * plotHeight;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(width - padding.right, y);
      ctx.stroke();
      
      // Etiquetas Y
      const value = maxY - (i / 5) * rangeY;
      ctx.fillStyle = '#666';
      ctx.font = '10px monospace';
      ctx.fillText(value.toFixed(0), padding.left - 45, y + 3);
    }
    
    // Ejes
    ctx.strokeStyle = '#5dade2';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padding.left, padding.top);
    ctx.lineTo(padding.left, height - padding.bottom);
    ctx.lineTo(width - padding.right, height - padding.bottom);
    ctx.stroke();
    
    // Línea del espectro
    ctx.strokeStyle = '#e74c3c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    
    this.datosEspectro.forEach((p, index) => {
      const x = padding.left + ((p.frecuencia - minX) / rangeX) * plotWidth;
      const y = height - padding.bottom - ((p.intensidad - minY) / rangeY) * plotHeight;
      
      if (index === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });
    ctx.stroke();
    
    // Relleno bajo la curva
    ctx.lineTo(width - padding.right, height - padding.bottom);
    ctx.lineTo(padding.left, height - padding.bottom);
    ctx.closePath();
    ctx.fillStyle = 'rgba(231, 76, 60, 0.1)';
    ctx.fill();
    
    // Línea de referencia HI (1420.4 MHz)
    const hiX = padding.left + ((1420.405751 - minX) / rangeX) * plotWidth;
    if (hiX >= padding.left && hiX <= width - padding.right) {
      ctx.strokeStyle = '#2ecc71';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(hiX, padding.top);
      ctx.lineTo(hiX, height - padding.bottom);
      ctx.stroke();
      ctx.setLineDash([]);
      
      ctx.fillStyle = '#2ecc71';
      ctx.font = '10px monospace';
      ctx.fillText('HI 1420.4 MHz', hiX + 5, padding.top + 15);
    }
    
    // Etiquetas X
    ctx.fillStyle = '#aaa';
    ctx.font = '10px monospace';
    for (let i = 0; i <= 5; i++) {
      const x = padding.left + (i / 5) * plotWidth;
      const freq = minX + (i / 5) * rangeX;
      ctx.fillText(freq.toFixed(1), x - 20, height - padding.bottom + 20);
    }
    
    // Títulos de ejes
    ctx.fillStyle = '#ccc';
    ctx.font = '12px sans-serif';
    ctx.fillText('Frecuencia (MHz)', width / 2 - 50, height - 10);
    
    ctx.save();
    ctx.translate(20, height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('Intensidad', -20, 0);
    ctx.restore();
    
    // Tooltip en hover
    if (this.hoverInfo) {
      const hoverX = padding.left + ((this.hoverInfo.frecuencia - minX) / rangeX) * plotWidth;
      const hoverY = height - padding.bottom - ((this.hoverInfo.intensidad - minY) / rangeY) * plotHeight;
      
      ctx.fillStyle = 'rgba(0,0,0,0.8)';
      ctx.fillRect(hoverX - 60, hoverY - 30, 120, 28);
      
      ctx.fillStyle = '#fff';
      ctx.font = '10px monospace';
      ctx.fillText(`${this.hoverInfo.frecuencia.toFixed(3)} MHz`, hoverX - 55, hoverY - 12);
      ctx.fillStyle = '#e74c3c';
      ctx.fillText(`${this.hoverInfo.intensidad.toFixed(1)}`, hoverX - 55, hoverY);
    }
    
    // Mostrar punto seleccionado
    if (this.puntoSeleccionado) {
      const selX = padding.left + ((this.puntoSeleccionado.frecuencia - minX) / rangeX) * plotWidth;
      const selY = height - padding.bottom - ((this.puntoSeleccionado.intensidad - minY) / rangeY) * plotHeight;
      
      // Círculo de selección
      ctx.fillStyle = '#3498db';
      ctx.beginPath();
      ctx.arc(selX, selY, 7, 0, 2 * Math.PI);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
      
      // Info del punto
      ctx.fillStyle = 'rgba(0,0,0,0.9)';
      ctx.fillRect(selX - 70, selY - 40, 140, 35);
      
      ctx.fillStyle = '#3498db';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(`${this.puntoSeleccionado.frecuencia.toFixed(3)} MHz`, selX - 65, selY - 22);
      ctx.fillStyle = '#fff';
      ctx.fillText(`Intensidad: ${this.puntoSeleccionado.intensidad.toFixed(1)}`, selX - 65, selY - 8);
    }
  }
  
  // ==================== EVENTOS DEL MOUSE ====================
  
  onCanvasMouseMove(event: MouseEvent) {
    const canvas = this.espectroCanvas?.nativeElement;
    if (!canvas || this.datosEspectro.length === 0) {
      this.hoverInfo = null;
      return;
    }
    
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const x = (event.clientX - rect.left) * scaleX;
    
    const padding = { left: 60, right: 50 };
    const width = canvas.width;
    const plotWidth = width - padding.left - padding.right;
    
    if (x < padding.left || x > width - padding.right) {
      this.hoverInfo = null;
      this.programarDibujo();
      return;
    }
    
    const { minX, rangeX } = this.espectroBounds;
    
    const targetFreq = minX + ((x - padding.left) / plotWidth) * rangeX;
    let closest = this.datosEspectro[0];
    let bestDist = Math.abs(closest.frecuencia - targetFreq);
    
    for (const point of this.datosEspectro) {
      const dist = Math.abs(point.frecuencia - targetFreq);
      if (dist < bestDist) {
        bestDist = dist;
        closest = point;
      }
    }
    
    if (Math.abs(closest.frecuencia - targetFreq) < (rangeX / plotWidth) * 20) {
      this.hoverInfo = { frecuencia: closest.frecuencia, intensidad: closest.intensidad };
    } else {
      this.hoverInfo = null;
    }
    this.programarDibujo();
  }
  
  onCanvasMouseLeave() {
    this.hoverInfo = null;
    this.dibujarGrafico();
  }
  
  onCanvasClick(event: MouseEvent) {
    const canvas = this.espectroCanvas?.nativeElement;
    if (!canvas || this.datosEspectro.length === 0) return;
    
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const scaleX = canvas.width / rect.width / dpr;
    const scaleY = canvas.height / rect.height / dpr;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;
    
    const padding = { left: 60, right: 50, top: 30, bottom: 50 };
    const width = canvas.width / dpr;
    const plotWidth = width - padding.left - padding.right;
    const height = canvas.height / dpr;
    const plotHeight = height - padding.top - padding.bottom;
    
    // Verificar que el click está dentro del área del gráfico
    if (x < padding.left || x > width - padding.right || 
        y < padding.top || y > height - padding.bottom) {
      this.puntoSeleccionado = null;
      this.dibujarGrafico();
      return;
    }
    
    const { minX, rangeX } = this.espectroBounds;
    
    const targetFreq = minX + ((x - padding.left) / plotWidth) * rangeX;
    let closest = this.datosEspectro[0];
    let bestDist = Math.abs(closest.frecuencia - targetFreq);
    
    for (const point of this.datosEspectro) {
      const dist = Math.abs(point.frecuencia - targetFreq);
      if (dist < bestDist) {
        bestDist = dist;
        closest = point;
      }
    }
    
    this.puntoSeleccionado = { frecuencia: closest.frecuencia, intensidad: closest.intensidad };
    this.dibujarGrafico();
  }
  
  // Wrappers para la plantilla
  verObservacion(obs: Observacion) {
    this.seleccionarObservacion(obs);
  }

  handleChartHover(event: MouseEvent) {
    this.onCanvasMouseMove(event);
  }

  clearHover() {
    this.onCanvasMouseLeave();
  }
  
  handleCanvasClick(event: MouseEvent) {
    this.onCanvasClick(event);
  }

  /**
   * Alternativa de teclado al ratón: recorre el espectro con las flechas y
   * selecciona el punto enfocado. WCAG 2.1.1 (Keyboard).
   */
  handleCanvasKeydown(event: KeyboardEvent) {
    if (this.datosEspectro.length === 0) return;

    const total = this.datosEspectro.length;
    const step = Math.max(1, Math.round(total / 40));
    let index = this.puntoSeleccionado
      ? this.datosEspectro.findIndex(
          (p) => p.frecuencia === this.puntoSeleccionado?.frecuencia
        )
      : -1;

    switch (event.key) {
      case 'ArrowRight':
        index = index < 0 ? 0 : Math.min(total - 1, index + step);
        break;
      case 'ArrowLeft':
        index = index < 0 ? total - 1 : Math.max(0, index - step);
        break;
      case 'Home':
        index = 0;
        break;
      case 'End':
        index = total - 1;
        break;
      case 'Escape':
        event.preventDefault();
        this.puntoSeleccionado = null;
        this.hoverInfo = null;
        this.dibujarGrafico();
        return;
      default:
        return;
    }

    event.preventDefault();
    this.puntoSeleccionado = this.datosEspectro[index];
    this.hoverInfo = { ...this.puntoSeleccionado };
    this.dibujarGrafico();
  }

  // ==================== UTILIDADES ====================
  
  descargarCSV(obs: Observacion) {
    if (obs.csv_data) {
      // El CSV ya está en memoria: descarga directa
      const blob = new Blob([obs.csv_data], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${obs.fecha}_${obs.localizacion}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    // El CSV no se ha cargado todavía (p.ej. auto-selección sin esperar): lo descargamos directamente
    if (obs.csv_url) {
      const a = document.createElement('a');
      a.href = obs.csv_url;
      a.download = `${obs.fecha}_${obs.localizacion}.csv`;
      a.click();
    }
  }
  
  getIconoOrden(tipo: 'fecha' | 'localizacion' | 'pico'): string {
    if (this.tipoOrden !== tipo) return '↕️';
    return this.ordenAscendente ? '↓' : '↑';
  }

  ngOnDestroy() {
    this.csvSubscription?.unsubscribe();
    if (this.rafDrawId !== null) {
      cancelAnimationFrame(this.rafDrawId);
      this.rafDrawId = null;
    }
  }
}