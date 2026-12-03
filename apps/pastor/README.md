# @setflow/pastor

React web app for pastors (:5174 in development; Vite proxies `/api` and `/uploads` to the API).

- Pick an upcoming service and fill in the sermon: title and speaker.
- **Enter verses:** references like `Juan 3:16` or `Roma 8:28-30`, one or two translations each (Bisaya Ang Biblia 1917, English KJV, Tagalog Ang Dating Biblia 1905), with a live slide preview. Optional main-point slides.
- **Upload slides:** a .pptx or PDF. The server converts it to one PNG per slide (LibreOffice, then Poppler's `pdftoppm`) and keeps the original for download.
- Submit, and see whether the projector laptop has synced it since.

Server setup for uploads: install LibreOffice and Poppler, or point `SOFFICE_PATH` and `PDFTOPPM_PATH` in `server/.env` at them. Without them, uploads fail with a plain message and verse mode still works. Files are stored in `UPLOAD_DIR` (default `server/uploads`) and served at `/uploads/<random folder>/…`.
