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

  ngOnDestroy(): void {
    void this.detenerCamara();
  }

  async cambiarModo(modo: ModoLector): Promise<void> {
    await this.detenerCamara();
    this.modo.set(modo);
    this.error.set('');
  }

  async cerrarCamara(): Promise<void> {
    await this.detenerCamara();
  }

  async iniciarCamara(): Promise<void> {
    if (this.iniciandoCamara() || this.cargando()) return;
    this.error.set('');
    this.camaraActiva.set(true);
    this.iniciandoCamara.set(true);
    try {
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

  async alternarCamara(event: Event): Promise<void> {
    const activar = (event.target as HTMLInputElement).checked;
    if (activar) await this.iniciarCamara();
    else await this.cerrarCamara();
  }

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
        contenido = await this.lector.scanFile(archivo, false);
      } catch {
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

  async validarManual(): Promise<void> {
    const ordenId = this.ordenManual().trim();
    if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(ordenId)) {
      this.error.set('Ingresá un orden_id válido.');
      return;
    }
    await this.buscarVenta(ordenId);
  }

  async confirmarUso(): Promise<void> {
    const venta = this.venta();
    if (!venta || this.confirmando()) return;

    this.confirmando.set(true);
    this.error.set('');
    try {
      const actualizada = await this.ordenService.marcarVentaUsada(venta.orden_id);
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

  esPedidoCandy(venta: VentaParaValidar): boolean {
    return venta.funcion_id === null && !venta.entradas_vendidas && venta.productos.length > 0;
  }

  volverAlLector(): void {
    this.venta.set(null);
    this.error.set('');
    this.mensaje.set('');
  }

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

  // Punto en común de los tres modos: busca la venta, valida el token y el estado,
  // y acepta tanto órdenes con entradas como compras independientes de Candy Bar.
  private async buscarVenta(ordenId: string, token?: string): Promise<void> {
    this.error.set('');
    this.mensaje.set('');
    if (this.validando) return;
    this.validando = true;
    this.cargando.set(true);
    try {
      const venta = await this.ordenService.obtenerVentaParaValidar(ordenId, token);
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
        await this.detenerCamara();
        this.venta.set(venta);
        return;
      }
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

  // El QR generado en la compra trae texto plano con líneas "ORDEN: ..." y "TOKEN: ...";
  // acá se extraen ambos valores con una expresión regular.
  private extraerDatosQr(contenido: string): DatosQr | null {
    const ordenId = contenido.match(/(?:^|\n)ORDEN:\s*([\da-f-]{36})/i)?.[1];
    const token = contenido.match(/(?:^|\n)TOKEN:\s*([\da-f-]{36})/i)?.[1];
    if (!ordenId || !token) return null;
    return { ordenId, token };
  }

  private async ampliarImagen(archivo: File): Promise<File> {
    const imagen = new Image();
    const url = URL.createObjectURL(archivo);
    try {
      await new Promise<void>((resolve, reject) => {
        imagen.onload = () => resolve();
        imagen.onerror = () => reject(new Error('No se pudo abrir la imagen seleccionada.'));
        imagen.src = url;
      });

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
      contexto.imageSmoothingEnabled = false;
      contexto.drawImage(imagen, 0, 0, canvas.width, canvas.height);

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

  private limpiarValidacion(): void {
    this.venta.set(null);
    this.ordenManual.set('');
    this.error.set('');
  }
}
