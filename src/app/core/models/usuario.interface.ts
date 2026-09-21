export type RolUsuario = 'admin' | 'empleado' | 'cliente';

export interface Usuario {
	id: string;
	email: string;
	nombre: string;
	apellido: string;
	rol: RolUsuario;
	fecha_nacimiento: string | null;
	creado_en?: string;
}
