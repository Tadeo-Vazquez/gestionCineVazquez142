ALTER TABLE public.perfiles
	ADD COLUMN IF NOT EXISTS saldo_credito numeric(12, 2) NOT NULL DEFAULT 0;

ALTER TABLE public.ventas
	ADD COLUMN IF NOT EXISTS reembolsada boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.devolver_venta_antes_funcion(p_orden_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
	v_usuario_id uuid := auth.uid();
	v_duenio_id uuid;
	v_monto numeric(12, 2);
	v_usada boolean;
	v_reembolsada boolean;
	v_inicio timestamp with time zone;
BEGIN
	IF v_usuario_id IS NULL THEN
		RAISE EXCEPTION 'Debes iniciar sesión para solicitar una devolución.';
	END IF;

	SELECT venta.user_id, venta.monto_entradas, venta.usada, venta.reembolsada, funcion.fecha_hora_inicio
	INTO v_duenio_id, v_monto, v_usada, v_reembolsada, v_inicio
	FROM public.ventas AS venta
	JOIN public.funciones AS funcion ON funcion.id = venta.funcion_id
	WHERE venta.orden_id = p_orden_id
	FOR UPDATE OF venta;

	IF NOT FOUND THEN
		RAISE EXCEPTION 'No se encontró una venta de entradas reembolsable.';
	END IF;
	IF v_duenio_id IS DISTINCT FROM v_usuario_id THEN
		RAISE EXCEPTION 'No puedes solicitar la devolución de una compra ajena.';
	END IF;
	IF v_reembolsada THEN
		RAISE EXCEPTION 'Esta compra ya fue reembolsada.';
	END IF;
	IF v_usada THEN
		RAISE EXCEPTION 'No se puede reembolsar una entrada que ya fue utilizada.';
	END IF;
	IF v_inicio <= now() THEN
		RAISE EXCEPTION 'La función ya comenzó y la compra no admite devolución.';
	END IF;
	IF v_monto IS NULL OR v_monto <= 0 THEN
		RAISE EXCEPTION 'La compra no tiene un importe reembolsable.';
	END IF;

	UPDATE public.perfiles
	SET saldo_credito = COALESCE(saldo_credito, 0) + v_monto
	WHERE id = v_usuario_id;
	IF NOT FOUND THEN
		RAISE EXCEPTION 'No se encontró el perfil para acreditar el saldo.';
	END IF;

	UPDATE public.ventas
	SET reembolsada = true
	WHERE orden_id = p_orden_id;

	RETURN v_monto;
END;
$function$;

REVOKE ALL ON FUNCTION public.devolver_venta_antes_funcion(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.devolver_venta_antes_funcion(uuid) TO authenticated;