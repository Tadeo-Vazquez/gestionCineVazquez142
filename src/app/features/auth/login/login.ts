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

  // Estado para el modo Admin oculto
  isAdminMode = signal(false);
  private clickCount = 0;
  private clickTimer: any;

  // Método 1: Clics rápidos sobre un elemento (ej. el h1)
  onAdminTrigger() {
    console.log('click');
    
    this.clickCount++;
    clearTimeout(this.clickTimer);

    if (this.clickCount >= 5) {
      this.activateAdminMode();
      this.clickCount = 0;
      return;
    }

    // Reinicia el contador si pasan más de 1.5s entre clics
    this.clickTimer = setTimeout(() => {
      this.clickCount = 0;
    }, 1500);
  }

  private activateAdminMode() {
    this.isAdminMode.set(!this.isAdminMode());
    this.errorMessage.set(null);
    this.loginForm.patchValue({
      email: '',
      password: ''
    });
  }

  onQuickAccess() {
    this.loginForm.patchValue({
      email: this.isAdminMode() ? 'tadeovazquez002@gmail.com' : 'tadeovazquez2006@gmail.com',
      password: 'hola123'
    });
  }

  onEmployeeQuickAccess() {
    this.loginForm.patchValue({
      email: 'empleado@gmail.com',
      password: 'hola123'
    });
  }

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
      if (error) throw new Error('Credenciales incorrectas.');

      const user = await this.auth.getUser();
      const role = user?.app_metadata?.['role'];
      const normalizedRole = typeof role === 'string' ? role.trim().toLowerCase() : '';

      if (this.isAdminMode()) {
        if (!['admin', 'empleado'].includes(normalizedRole)) {
          await this.auth.signOut();
          this.isAdminMode.set(false);
          this.loginForm.reset();
          throw new Error('Esta cuenta no tiene permisos de administración o empleado.');
        }
      }

      if (normalizedRole === 'admin') {
        this.router.navigate(['/admin']);
      } else if (normalizedRole === 'empleado') {
        this.router.navigate(['/empleado/validar-qr']);
      } else {
        this.router.navigate(['/peliculas']);
      }
    } catch (error: any) {
      this.errorMessage.set(error.message || 'No pudimos iniciar sesión. Intenta nuevamente en unos segundos.')
      if (this.isAdminMode()) {
        this.loginForm.patchValue({ email: '' });
      }
    } finally {
      this.isLoading.set(false)
    }
  }


}
