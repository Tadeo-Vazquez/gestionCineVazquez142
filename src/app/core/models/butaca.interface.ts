export type TipoButaca = 'estandar' | 'vip' | 'adaptada' | string;

export interface Butaca {
	id: number;
	sala_id: number | null;
	fila: string;
	columna: number;
	numero_asiento: number;
	tipo: TipoButaca | null;
}

export interface ButacaOcupada {
	id: string;
	funcion_id: string | null;
	butaca_id: number | null;
	user_id: string | null;
	session_id: string | null;
	expires_at: string;
	created_at?: string | null;
}
