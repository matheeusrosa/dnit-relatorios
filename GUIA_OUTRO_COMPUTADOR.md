# Trabalhar em dois computadores (GitHub)

Repositório (privado): https://github.com/matheeusrosa/dnit-relatorios

## Preparar o outro computador (só na primeira vez)

1. Instale:
   - Git: https://git-scm.com/download/win
   - Python 3.14: https://www.python.org/downloads/ (marque **Add python.exe to PATH**)
   - App Claude: https://claude.ai/download (entre com a sua conta)
2. Abra o **PowerShell** e baixe o projeto. Vai abrir uma janela para entrar no GitHub:

   ```powershell
   git clone https://github.com/matheeusrosa/dnit-relatorios.git "$HOME\Documents\DNIT Relatórios"
   ```

3. Entre na pasta:

   ```powershell
   cd "$HOME\Documents\DNIT Relatórios"
   ```

4. Instale os componentes:

   ```powershell
   python -m pip install -r requirements.txt
   ```

5. Identifique-se para o Git:

   ```powershell
   git config user.name "Matheus Rosa"
   ```

   ```powershell
   git config user.email "matheeusrosa@users.noreply.github.com"
   ```

6. No app Claude, aba **Code**, escolha a pasta `Documents\DNIT Relatórios`.
7. Dê dois cliques em `INICIAR_SISTEMA.bat` ou `INICIAR_ELABORADOR_RT.bat`.

## Rotina

**Ao começar**, peça ao Claude: *"baixe a versão mais recente do GitHub"*.

**Ao terminar**, feche as janelas pretas dos servidores e peça: *"salve tudo e envie para o GitHub"*.
Só desligue depois que ele confirmar o envio.

Comandos equivalentes (um de cada vez):

```powershell
git pull --ff-only
```

```powershell
git add -A
```

```powershell
git commit -m "Trabalho do dia"
```

```powershell
git push
```

## Cuidados

- **Um computador por vez.** Alterações no mesmo banco de dados em dois lugares não podem ser juntadas.
- Se o Git avisar de **conflito** ou recusar o envio, não force: peça ajuda ao Claude.
- **Não execute `seed_data.py` diretamente**: ele apaga e recria o banco do sistema.
- Sem a pasta do OneDrive `COORDENAÇÃO ALTAMIRA`, **não use os botões de sincronizar** e não espere que o dossiê e a busca de arquivos funcionem.
- A chave do Gemini não vai para o GitHub. Cadastre de novo no chat do Elaborador, se usar.
- A conversa com o Claude não passa de um computador para outro; os arquivos passam.
- O repositório contém dados do contrato. Mantenha-o **privado**.

## Atualizações do Elaborador original

O histórico antigo do `elaborador-relatorios` (ligado ao repositório `dihegorc/elaborador-relatorios`)
ficou guardado no computador original, em `Downloads\DNIT_backup_git_elaborador`.
