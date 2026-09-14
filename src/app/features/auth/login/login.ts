import { Component, inject, signal } from '@angular/core';
import { Auth } from '../../../core/services/auth';
import { Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';

@Component({
  imports: [ConfirmModal, ReactiveFormsModule, RouterLink],
  selector: 'app-login',
  styleUrl: './login.css',
  templateUrl: './login.html',
})
export class Login {

  private formBuilder = inject(FormBuilder)
  private auth = inject(Auth)
  private router = inject(Router)

  // Formulario reactivo: centraliza los valores y sus reglas de validación.
  loginForm = this.formBuilder.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]]
  })

  isLoading = signal(false) 
  errorMessage = signal<string | null>(null)

  async onSubmit() {
    // No se consulta Supabase hasta que los datos mínimos son válidos.
    if (this.loginForm.invalid) {
      return
    }
    this.isLoading.set(true)
    this.errorMessage.set(null)
    const { email, password } = this.loginForm.value
    try {
      // El servicio mantiene la lógica de autenticación fuera del componente visual.
      const {error} = await this.auth.signIn(email!, password!)
      if (error) throw error
      this.router.navigate(['peliculas'])
    } catch (error: any) {
      this.errorMessage.set(error.message || 'No pudimos iniciar sesión. Intenta nuevamente en unos segundos.')
    } finally {
      this.isLoading.set(false)
    }
  }


}
