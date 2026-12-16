#!/bin/sh
# Installs arcade, 1v1 games in the terminal:
#   curl -fsSL https://arcade.bnm.st/install.sh | sh
# Run it again to update.
set -eu

repo="bnmwag/arcade"

case "$(uname -s)-$(uname -m)" in
	Darwin-arm64) target="darwin-arm64" ;;
	Darwin-x86_64) target="darwin-x64" ;;
	Linux-x86_64) target="linux-x64" ;;
	*)
		echo "Sorry, there's no arcade build for $(uname -s) $(uname -m) yet." >&2
		exit 1
		;;
esac

dir="${ARCADE_INSTALL_DIR:-$HOME/.local/bin}"
mkdir -p "$dir"

echo "Downloading arcade for $target..."
curl -fsSL "https://github.com/$repo/releases/latest/download/arcade-$target" -o "$dir/arcade.download"
chmod +x "$dir/arcade.download"
mv "$dir/arcade.download" "$dir/arcade"

case ":$PATH:" in
	*":$dir:"*)
		echo "Done. Start it with: arcade"
		exit 0
		;;
esac

# The folder isn't on the PATH yet: add it to the shell's startup file.
case "$(basename "${SHELL:-sh}")" in
	zsh) profile="$HOME/.zshrc" ;;
	bash) [ "$(uname -s)" = "Darwin" ] && profile="$HOME/.bash_profile" || profile="$HOME/.bashrc" ;;
	*) profile="$HOME/.profile" ;;
esac
line="export PATH=\"$dir:\$PATH\""
if ! grep -qsF "$line" "$profile"; then
	printf '\n# arcade\n%s\n' "$line" >> "$profile"
fi

echo "Done. Open a new terminal window, then start it with: arcade"
echo "(Or right now: $dir/arcade)"
