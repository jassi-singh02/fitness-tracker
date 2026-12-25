# Asks for a password and prints the two login settings. The password itself is never saved.
# Run it with: python make_password.py
import secrets
import sys
from getpass import getpass
import bcrypt

password = getpass("Choose a password (at least 12 characters): ")
if len(password) < 12:
    sys.exit("Too short. This password is all that protects your data online.")
if len(password.encode()) > 72:
    sys.exit("Too long. The limit is 72 characters.")
if getpass("Type it again: ") != password:
    sys.exit("Those didn't match.")

print()
print(f"APP_PASSWORD_HASH='{bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()}'")
print(f"JWT_SECRET='{secrets.token_urlsafe(48)}'")
