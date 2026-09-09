import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../../core/services/auth';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';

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

  registerForm = this.formBuilder.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]]
  })

  isLoading = signal(false) 
  errorMessage = signal<string | null>(null)
  successMessage = signal<string | null>(null)

  async onSubmit() {
    if (this.registerForm.invalid) {
      return
    }
    this.isLoading.set(true)
    this.errorMessage.set(null)
    const { email, password } = this.registerForm.value
    try {
      const {data , error} = await this.auth.signUp(email!, password!)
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
