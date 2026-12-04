Set-Location -Path $PSScriptRoot

# Mantiene la identidad local del repositorio en Steen2G sin alterar --global
git config user.name "Steen2G"
git config user.email "tu_correo_de_steen2g@ejemplo.com"

Write-Host "Descargando cambios desde origin/main..." -ForegroundColor Cyan
git fetch origin

Write-Host "Elige como aplicar los cambios:" -ForegroundColor Yellow
Write-Host "  [1] git pull --ff-only origin main (seguro: solo si no hay cambios locales en conflicto)"
Write-Host "  [2] git pull origin main (combina cambios locales y remotos)"
Write-Host "  [3] git reset --hard origin/main (forzado: sobrescribe archivos rastreados con GitHub)"

$opcion = Read-Host "Selecciona 1, 2 o 3 (Enter para 1)"
if ([string]::IsNullOrWhiteSpace($opcion)) {
    $opcion = "1"
}

switch ($opcion) {
    "1" {
        git pull --ff-only origin main
    }
    "2" {
        git pull origin main
    }
    "3" {
        $confirmar = Read-Host "Esto descartara cambios locales en archivos rastreados. Escribe SI para confirmar"
        if ($confirmar -eq "SI") {
            git reset --hard origin/main
            git branch --set-upstream-to=origin/main main
        } else {
            Write-Host "Operacion cancelada." -ForegroundColor Red
            exit 1
        }
    }
    default {
        Write-Host "Opcion no valida. Ejecutando opcion 1 por defecto..." -ForegroundColor Yellow
        git pull --ff-only origin main
    }
}

Write-Host "`nEstado actual del repositorio:" -ForegroundColor Cyan
git status