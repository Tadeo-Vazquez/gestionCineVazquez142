import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../../core/services/auth';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';
import { convertirFechaNacimiento, formatearFechaNacimiento } from '../../../shared/utils/fecha-format';

// Formulario de registro de clientes. Los datos de perfil (nombre, fecha de
// nacimiento, etc.) se guardan como user_metadata del usuario en Supabase Auth.
@Component({
  imports: [ConfirmModal, ReactiveFormsModule, RouterLink],
  selector: 'app-register',
  styleUrl: './register.css',
  templateUrl: './register.html',
})
export class Register {

  private formBuilder = inject(FormBuilder)
  private auth = inject(Auth)
  private router = inject(Router)

  // El formulario agrupa credenciales y datos del perfil con validaciones de entrada.
  registerForm = this.formBuilder.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    nombre: ['', [Validators.required, Validators.maxLength(30)]],
    apellido: ['', [Validators.required, Validators.maxLength(30)]],
    // La expresión valida únicamente el formato visual: DD / MM / AAAA.
    fecha_nacimiento: ['', [Validators.required, Validators.pattern(/^\d{2} \/ \d{2} \/ \d{4}$/)]],
    tipo_sangre: ['', Validators.maxLength(3)],
    color_ojos: ['', Validators.maxLength(50)],
    dias_vacaciones: [0, [Validators.required, Validators.min(0), Validators.max(365)]]
  })

  isLoading = signal(false) 
  errorMessage = signal<string | null>(null)
  successMessage = signal<string | null>(null)

  formatearFechaNacimiento(event: Event) {
    // Normaliza la fecha mientras se escribe para mantener un formato único.
    const input = event.target as HTMLInputElement
    const formattedValue = formatearFechaNacimiento(input.value)

    input.value = formattedValue
    this.registerForm.controls.fecha_nacimiento.setValue(formattedValue, { emitEvent: false })
  }

  async onSubmit() {
    // La validación del formulario evita enviar datos incompletos al backend.
    if (this.registerForm.invalid) {
      return
    }
    this.isLoading.set(true)
    this.errorMessage.set(null)
    const { email, password, nombre, apellido, fecha_nacimiento, tipo_sangre, color_ojos, dias_vacaciones } = this.registerForm.value
    // Convierte la fecha escrita por el usuario y comprueba que sea real.
    const fechaNacimiento = convertirFechaNacimiento(fecha_nacimiento)

    if (!fechaNacimiento) {
      this.errorMessage.set('Ingresá una fecha de nacimiento válida.')
      this.isLoading.set(false)
      return
    }

    try {
      // Auth delega en Supabase la creación de credenciales y metadata del perfil.
      const { data, error } = await this.auth.signUp(email!, password!, {
        nombre: nombre!,
        apellido: apellido!,
        fecha_nacimiento: fechaNacimiento,
        tipo_sangre: tipo_sangre || '',
        color_ojos: color_ojos || '',
        dias_vacaciones: dias_vacaciones ?? 0,
      })
      if (error) throw error
      if (data.user?.identities?.length === 0) {
        this.errorMessage.set('Este correo ya esta registrado, intenta iniciar sesion')
      }else{
        this.successMessage.set('Te has registrado correctamente')
        this.registerForm.reset()
      }
      // this.router.navigate(['peliculas'])
    } catch (error: any) {
      this.errorMessage.set(error.message || 'No pudimos registrarte. Intenta nuevamente en unos segundos.')
    } finally {
      this.isLoading.set(false)
    }
  }



}
