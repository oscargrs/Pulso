# Gera o APK de instalação do Pulso para celulares (Android com processador ARM).
#
# Uso, no PowerShell, a partir da pasta do projeto:
#   .\scripts\gerar-apk.ps1
#
# O APK sai em dist\Pulso-<versão>.apk.
#
# Por que a pasta C:\pb: o Windows limita caminhos a 260 caracteres e o build nativo
# (react-native-reanimated) passa disso dentro de Documents\GitHub. O script copia o
# projeto para um caminho curto e compila lá. Ative os caminhos longos do Windows (veja
# DECISOES.md) ou mova o projeto para um caminho curto, e isso deixa de ser necessário.
#
# Assinatura: a chave fica em %USERPROFILE%\.pulso (fora do projeto e do git). Guarde uma
# cópia dela. Sem a MESMA chave, o Android não aceita instalar uma atualização por cima, e
# reinstalar do zero apaga os dados salvos no celular.

# 'Continue': no PowerShell 5.1, avisos que o Gradle e o npx escrevem na saída de erro
# viram erro fatal com 'Stop'. Cada etapa confere o código de saída e para se falhar.
$ErrorActionPreference = 'Continue'

$projeto = Split-Path -Parent $PSScriptRoot
$build = 'C:\pb'
$assinatura = Join-Path $env:USERPROFILE '.pulso\assinatura.properties'
$sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'

if (-not (Test-Path $assinatura)) {
    Write-Error "Chave de assinatura não encontrada em $assinatura. Veja DECISOES.md (Fase 5)."
    exit 1
}

Write-Host '1/4 Copiando o projeto para' $build
if (Test-Path "$build\src") { Remove-Item "$build\src" -Recurse -Force }
if (Test-Path 'C:\pc') { Remove-Item 'C:\pc' -Recurse -Force }
# Exclui só as pastas da raiz: as pastas "android" dentro de node_modules são necessárias
robocopy $projeto $build /E /NFL /NDL /NJH /NJS /NP `
    /XD "$projeto\.git" "$projeto\android" "$projeto\.expo" "$projeto\dist" `
    /XF '*.mp4' '.env*' | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Falha ao copiar o projeto (robocopy $LASTEXITCODE)." }

Write-Host '2/4 Gerando o projeto Android'
Push-Location $build
try {
    $env:CI = '1'
    npx expo prebuild --platform android --clean
    if ($LASTEXITCODE -ne 0) { throw 'Falha no expo prebuild.' }

    # O prebuild --clean apaga este arquivo
    "sdk.dir=$($sdk -replace '\\', '/')" | Set-Content -Encoding ascii 'android\local.properties'

    # Troca a assinatura de debug pela chave do Pulso no build de release
    $gradle = 'android\app\build.gradle'
    $texto = Get-Content $gradle -Raw
    $configRelease = @"
        release {
            def p = new Properties()
            file('$($assinatura -replace '\\', '/')').withInputStream { p.load(it) }
            storeFile file(p['storeFile'])
            storePassword p['storePassword']
            keyAlias p['keyAlias']
            keyPassword p['keyPassword']
        }
    }
    buildTypes {
"@
    $texto = $texto -replace '(?s)(signingConfigs \{\s*debug \{.*?\}\s*)\}\s*buildTypes \{', "`$1$configRelease"
    $texto = $texto -replace '(?s)(release \{\s*// Caution!.*?)signingConfig signingConfigs\.debug', '$1signingConfig signingConfigs.release'
    # O build de release usa pastas de nome maior (RelWithDebInfo, arm64-v8a) e o caminho de
    # alguns arquivos C++ passa de 260 caracteres. Compilar essa parte em C:\pc encurta o caminho.
    $texto = $texto -replace '(?m)^android \{', "android {`n    externalNativeBuild { cmake { buildStagingDirectory = file('C:/pc') } }"
    if ($texto -notmatch 'signingConfig signingConfigs\.release') {
        throw 'Não deu para configurar a assinatura no build.gradle (o modelo do Expo mudou?).'
    }
    # UTF-8 sem BOM (o Set-Content do PowerShell 5.1 poria BOM)
    [IO.File]::WriteAllText((Resolve-Path $gradle), $texto, (New-Object Text.UTF8Encoding $false))

    Write-Host '3/4 Compilando (leva alguns minutos)'
    Push-Location android
    try {
        .\gradlew.bat assembleRelease '-PreactNativeArchitectures=arm64-v8a,armeabi-v7a'
        if ($LASTEXITCODE -ne 0) { throw 'Falha na compilação.' }
    } finally { Pop-Location }
} finally { Pop-Location }

Write-Host '4/4 Copiando o APK'
$versao = (Get-Content "$projeto\app.json" -Raw | ConvertFrom-Json).expo.version
New-Item -ItemType Directory -Force "$projeto\dist" | Out-Null
$destino = "$projeto\dist\Pulso-$versao.apk"
Copy-Item "$build\android\app\build\outputs\apk\release\app-release.apk" $destino -Force
Write-Host "Pronto: $destino"
