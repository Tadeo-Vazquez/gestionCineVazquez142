import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnDestroy, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { VentaParaValidar, OrdenService } from '../../../core/services/orden';

type ModoLector = 'camara' | 'manual' | 'archivo';

interface DatosQr {
  ordenId: string;
  token: string;
}

// Interfaz del empleado para validar entradas o confirmar la entrega de pedidos Candy Bar por QR.
// Admite tres modos de lectura: cámara en vivo, archivo de imagen, o carga
// manual del orden_id. En los tres casos termina llamando a buscarVenta().
@Component({
  imports: [CurrencyPipe, DatePipe, FormsModule],
  selector: 'app-validar-qr',
  styleUrl: './validar-qr.css',
  templateUrl: './validar-qr.html',
})
export class ValidarQr implements OnDestroy {
  readonly modo = signal<ModoLector>('camara');
  readonly ordenManual = signal('');
  readonly venta = signal<VentaParaValidar | null>(null);
  readonly cargando = signal(false);
  readonly camaraActiva = signal(false);
  readonly iniciandoCamara = signal(false);
  readonly confirmando = signal(false);
  readonly error = signal('');
  readonly mensaje = signal('');
  private lector?: import('html5-qrcode').Html5Qrcode;
  private validando = false;

  constructor(private readonly ordenService: OrdenService) {}

  /** Detiene la cámara si el componente se destruye para liberar sus recursos. */
  ngOnDestroy(): void {
    void this.detenerCamara();
  }

  /** Cambia el método de lectura, detiene primero la cámara y limpia errores previos. */
  async cambiarModo(modo: ModoLector): Promise<void> {
    await this.detenerCamara();
    this.modo.set(modo);
    this.error.set('');
  }

  /** Apaga el lector de cámara cuando el usuario lo cierra. */
  async cerrarCamara(): Promise<void> {
    await this.detenerCamara();
  }

  /**
   * Inicializa el lector QR y solicita la cámara trasera del dispositivo.
   * Cada código detectado se envía al flujo común de extracción y validación.
   */
  async iniciarCamara(): Promise<void> {
    if (this.iniciandoCamara() || this.cargando()) return;
    this.error.set('');
    this.camaraActiva.set(true);
    this.iniciandoCamara.set(true);
    try {
      // Carga el lector bajo demanda para no importar la librería hasta necesitarla.
      const { Html5Qrcode } = await import('html5-qrcode');
      this.lector ??= new Html5Qrcode('qr-reader', { verbose: false });
      await this.lector.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (contenido) => void this.procesarContenido(contenido),
        () => undefined,
      );
      this.camaraActiva.set(true);
    } catch {
      this.camaraActiva.set(false);
      this.error.set('No se pudo iniciar la cámara. Revisá los permisos del navegador o cargá una imagen del QR.');
    } finally {
      this.iniciandoCamara.set(false);
    }
  }

  /** Interpreta el estado del control de cámara y la inicia o la apaga según corresponda. */
  async alternarCamara(event: Event): Promise<void> {
    const activar = (event.target as HTMLInputElement).checked;
    if (activar) await this.iniciarCamara();
    else await this.cerrarCamara();
  }

  /**
   * Intenta leer el QR de una imagen seleccionada.
   * Si el escaneo original falla, amplía la imagen y vuelve a intentarlo; al final
   * procesa el contenido y limpia el lector y el campo de archivo.
   */
  async leerArchivo(event: Event): Promise<void> {
    const archivo = (event.target as HTMLInputElement).files?.[0];
    if (!archivo) return;

    this.error.set('');
    this.cargando.set(true);
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      this.lector ??= new Html5Qrcode('qr-reader', { verbose: false });
      let contenido: string;
      try {
        // Primero usa la imagen tal como fue seleccionada.
        contenido = await this.lector.scanFile(archivo, false);
      } catch {
        // Si no se detecta el código, aumenta la resolución y realiza un segundo intento.
        this.lector.clear();
        const imagenAmpliada = await this.ampliarImagen(archivo);
        contenido = await this.lector.scanFile(imagenAmpliada, false);
      }
      await this.procesarContenido(contenido);
    } catch (error) {
      this.error.set(error instanceof Error
        ? error.message
        : 'No se encontró un código QR legible en la imagen.');
    } finally {
      try {
        this.lector?.clear();
      } catch {
      }
      this.lector = undefined;
      this.cargando.set(false);
      (event.target as HTMLInputElement).value = '';
    }
  }

  /**
   * Valida que el identificador ingresado manualmente tenga formato UUID y busca la venta.
   * Este modo no recibe token; la consulta se realiza con el identificador de la orden.
   */
  async validarManual(): Promise<void> {
    const ordenId = this.ordenManual().trim();
    if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(ordenId)) {
      this.error.set('Ingresá un orden_id válido.');
      return;
    }
    await this.buscarVenta(ordenId);
  }

  /**
   * Marca como usada la venta que ya se verificó.
   * Informa si otro empleado la confirmó primero, limpia la selección al tener éxito
   * y presenta un mensaje distinto para entradas y pedidos de Candy Bar.
   */
  async confirmarUso(): Promise<void> {
    const venta = this.venta();
    if (!venta || this.confirmando()) return;

    this.confirmando.set(true);
    this.error.set('');
    try {
      const actualizada = await this.ordenService.marcarVentaUsada(venta.orden_id);
      // Una respuesta falsa indica que la venta dejó de estar disponible para confirmar.
      if (!actualizada) {
        this.venta.set(null);
        this.error.set('Esta compra ya fue confirmada por otro empleado.');
        return;
      }
      this.limpiarValidacion();
      this.mensaje.set(this.esPedidoCandy(venta)
        ? 'Pedido de Candy Bar confirmado y marcado como entregado.'
        : 'Entrada confirmada. El ticket quedó marcado como usado.');
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudo confirmar la entrada.');
    } finally {
      this.confirmando.set(false);
    }
  }

  /** Determina si la venta representa un pedido de Candy Bar sin entradas de una función. */
  esPedidoCandy(venta: VentaParaValidar): boolean {
    return venta.funcion_id === null && !venta.entradas_vendidas && venta.productos.length > 0;
  }

  /** Regresa a la pantalla de lectura y limpia la venta seleccionada y los mensajes visibles. */
  volverAlLector(): void {
    this.venta.set(null);
    this.error.set('');
    this.mensaje.set('');
  }

  /**
   * Recibe el texto leído por cámara o archivo, extrae el identificador y el token del QR,
   * y deriva la orden al proceso común de búsqueda.
   */
  private async procesarContenido(contenido: string): Promise<void> {
    this.error.set('');
    this.mensaje.set('');
    if (this.validando) return;
    const datos = this.extraerDatosQr(contenido);
    if (!datos) {
      this.error.set('El QR no contiene una orden y un token válidos.');
      return;
    }

    await this.buscarVenta(datos.ordenId, datos.token);
  }

  /**
   * Punto común de validación para QR y entrada manual: consulta la venta al servicio,
   * rechaza órdenes inexistentes, usadas o sin elementos válidos, y muestra la venta
   * para que el empleado confirme su uso o la entrega.
   */
  private async buscarVenta(ordenId: string, token?: string): Promise<void> {
    this.error.set('');
    this.mensaje.set('');
    if (this.validando) return;
    this.validando = true;
    this.cargando.set(true);
    try {
      const venta = await this.ordenService.obtenerVentaParaValidar(ordenId, token);
      // Solo se permite continuar con una venta encontrada y aún no utilizada.
      if (!venta) {
        this.error.set('No encontramos una venta válida para este QR. Verificá el código e intentá otra vez.');
        return;
      }
      if (venta.usada) {
        this.error.set(this.esPedidoCandy(venta)
          ? 'Este pedido de Candy Bar ya fue entregado.'
          : 'Esta entrada ya fue utilizada.');
        return;
      }
      if (this.esPedidoCandy(venta)) {
        // El pedido de Candy Bar es válido aunque no tenga entradas ni una función asociada.
        await this.detenerCamara();
        this.venta.set(venta);
        return;
      }
      // Si no es un pedido Candy, debe tener una función y entradas vendidas.
      if (!venta.funcion_id || !venta.entradas_vendidas) {
        this.error.set('Esta orden no contiene entradas ni productos de Candy Bar para validar.');
        return;
      }
      await this.detenerCamara();
      this.venta.set(venta);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudo validar el QR.');
    } finally {
      this.validando = false;
      this.cargando.set(false);
    }
  }

  /**
   * Extrae del texto del QR los valores de las líneas ORDEN y TOKEN.
   * Devuelve null si falta cualquiera de los dos identificadores.
   */
  private extraerDatosQr(contenido: string): DatosQr | null {
    const ordenId = contenido.match(/(?:^|\n)ORDEN:\s*([\da-f-]{36})/i)?.[1];
    const token = contenido.match(/(?:^|\n)TOKEN:\s*([\da-f-]{36})/i)?.[1];
    if (!ordenId || !token) return null;
    return { ordenId, token };
  }

  /**
   * Amplía una imagen para facilitar la lectura de códigos QR pequeños.
   * Carga el archivo, calcula un factor de escala, lo dibuja en un canvas y devuelve
   * el resultado como PNG. Libera siempre la URL temporal al terminar.
   */
  private async ampliarImagen(archivo: File): Promise<File> {
    const imagen = new Image();
    const url = URL.createObjectURL(archivo);
    try {
      // Espera a que el navegador cargue la imagen antes de consultar sus dimensiones.
      await new Promise<void>((resolve, reject) => {
        imagen.onload = () => resolve();
        imagen.onerror = () => reject(new Error('No se pudo abrir la imagen seleccionada.'));
        imagen.src = url;
      });

      // Limita el tamaño de salida y evita volver a procesar una imagen que no se ampliaría.
      const dimensionMayor = Math.max(imagen.naturalWidth, imagen.naturalHeight);
      const escala = Math.min(3, 1200 / dimensionMayor);
      if (escala <= 1) {
        throw new Error('No se encontró un código QR legible. Probá con una imagen más nítida o la descarga original del comprobante.');
      }

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(imagen.naturalWidth * escala);
      canvas.height = Math.round(imagen.naturalHeight * escala);
      const contexto = canvas.getContext('2d');
      if (!contexto) throw new Error('No se pudo procesar la imagen del código QR.');
      // Desactiva el suavizado para conservar bordes definidos en los módulos del QR.
      contexto.imageSmoothingEnabled = false;
      contexto.drawImage(imagen, 0, 0, canvas.width, canvas.height);

      // Convierte el canvas a PNG para que el lector pueda escanear la imagen ampliada.
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((resultado) => {
          if (resultado) resolve(resultado);
          else reject(new Error('No se pudo ampliar la imagen del código QR.'));
        }, 'image/png');
      });
      return new File([blob], 'qr-ampliado.png', { type: 'image/png' });
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /** Detiene el escaneo activo, limpia el lector y actualiza el estado de cámara. */
  private async detenerCamara(): Promise<void> {
    this.camaraActiva.set(false);
    if (!this.lector?.isScanning) return;
    try {
      await this.lector.stop();
      this.lector.clear();
    } catch {
      this.lector = undefined;
    }
  }

  /** Restablece los datos de la venta validada, el campo manual y el mensaje de error. */
  private limpiarValidacion(): void {
    this.venta.set(null);
    this.ordenManual.set('');
    this.error.set('');
  }
}
