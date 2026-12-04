Set-Location -Path $PSScriptRoot

# Asegura identidad local para este repositorio sin afectar --global
git config user.name "Steen2G"
git config user.email "steen.kstiyo@gmail.com"

# Si usas SSH con llave dedicada (recomendado), descomenta la siguiente linea si hace falta:
# git remote set-url origin git@github.com:Steen2G/List-Kanto.git

git status

$mensaje = Read-Host "Escribe el mensaje del commit (Enter para 'Update project')"
if ([string]::IsNullOrWhiteSpace($mensaje)) {
    $mensaje = "Update project"
}

git add .
git commit -m $mensaje
git push -u origin main