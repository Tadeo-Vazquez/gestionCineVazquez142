import { createClient } from '@supabase/supabase-js';

// Reemplaza con los valores reales de tu proyecto
const SUPABASE_URL = 'https://nylktedjkxacvgtrhdhy.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_oCP7HsuXlwP8LaXaqPH_IA_PBiUqrYL' 

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function crearUsuario() {
  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: 'empleado@gmail.com',
    password: 'hola123',
    email_confirm: true,
    app_metadata: { role: 'empleado' },
  });

  if (error) {
    console.error('Error al crear usuario:', error.message);
  } else {
    console.log('Usuario creado con éxito:', data.user.id);
  }
}

crearUsuario();