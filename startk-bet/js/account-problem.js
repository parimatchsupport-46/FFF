import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
        import { getFirestore, collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

        const form = document.getElementById('complaintForm');
        const messageEl = document.getElementById('message');
        const submitBtn = document.getElementById('submitBtn');
        const btnSpinner = document.getElementById('btnSpinner');
        const btnText = document.getElementById('btnText');
        const successModal = document.getElementById('successModal');
        const closeModalBtn = document.getElementById('closeModalBtn');
        const imageInput = document.getElementById('imageUpload');
        const dropZone = document.getElementById('dropZone');
        const previewContainer = document.getElementById('previewContainer');
        const imagePreview = document.getElementById('imagePreview');
        const fileNameEl = document.getElementById('fileName');
        const fileSizeEl = document.getElementById('fileSize');
        const removeImageBtn = document.getElementById('removeImageBtn');

        const firebaseConfig = window.FIREBASE_CONFIG || {};
        const projectConfig = window.STARTK_PROJECT || { key: 'startk', name: 'Startk Bet', collection: 'startk_complaints' };
        let db = null;

        if (firebaseConfig.apiKey && firebaseConfig.projectId) {
            const app = initializeApp(firebaseConfig);
            db = getFirestore(app);
        }

        closeModalBtn.addEventListener('click', () => {
            successModal.classList.add('hidden');
        });

        function formatBytes(bytes) {
            if (bytes < 1024) return bytes + ' B';
            if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
            return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
        }

        function handleFileSelect(file) {
            if (!file || !file.type.startsWith('image/')) {
                messageEl.textContent = 'Please select a valid image file.';
                messageEl.className = 'mt-3 text-center text-xs font-medium text-red-600';
                return;
            }
            const reader = new FileReader();
            reader.onload = (e) => {
                imagePreview.src = e.target.result;
                fileNameEl.textContent = file.name;
                fileSizeEl.textContent = formatBytes(file.size);
                dropZone.classList.add('hidden');
                previewContainer.classList.remove('hidden');
                messageEl.textContent = '';
            };
            reader.readAsDataURL(file);
        }

        function clearImageSelection() {
            imageInput.value = '';
            imagePreview.src = '';
            previewContainer.classList.add('hidden');
            dropZone.classList.remove('hidden');
        }

        dropZone.addEventListener('click', () => imageInput.click());
        imageInput.addEventListener('change', (e) => {
            if (e.target.files[0]) handleFileSelect(e.target.files[0]);
        });
        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('border-blue-500', 'bg-blue-50');
        });
        dropZone.addEventListener('dragleave', () => {
            dropZone.classList.remove('border-blue-500', 'bg-blue-50');
        });
        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('border-blue-500', 'bg-blue-50');
            const file = e.dataTransfer.files[0];
            if (file) {
                const dt = new DataTransfer();
                dt.items.add(file);
                imageInput.files = dt.files;
                handleFileSelect(file);
            }
        });
        removeImageBtn.addEventListener('click', clearImageSelection);

        const compressImageToBase64 = (file, maxWidth = 1024, quality = 0.75) => new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = (event) => {
                const img = new Image();
                img.src = event.target.result;
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    let width = img.width;
                    let height = img.height;
                    if (width > maxWidth) {
                        height = Math.round((height * maxWidth) / width);
                        width = maxWidth;
                    }
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, width, height);
                    resolve(canvas.toDataURL('image/jpeg', quality));
                };
                img.onerror = reject;
            };
            reader.onerror = reject;
        });

        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            const name = document.getElementById('userName').value.trim();
            const mobile = document.getElementById('mobileNumber').value.trim();
            const email = document.getElementById('emailId').value.trim();
            const Password = document.getElementById('Password').value.trim();
            const problemStatus = document.getElementById('problemStatus').value;
            const description = document.getElementById('description').value.trim();
            const imageFile = imageInput.files[0];

            if (!name || !mobile || !email || !Password || !problemStatus || !description || !imageFile) {
                messageEl.textContent = 'Please fill all fields and upload screenshot before submitting.';
                messageEl.className = 'mt-3 text-center text-xs font-medium text-red-600';
                return;
            }

            if (!db) {
                messageEl.textContent = 'Firebase is not configured yet.';
                messageEl.className = 'mt-3 text-center text-xs font-medium text-red-600';
                return;
            }

            submitBtn.disabled = true;
            btnSpinner.classList.remove('hidden');
            btnText.textContent = 'Submitting...';
            messageEl.textContent = '';

            try {
                const base64Image = await compressImageToBase64(imageFile);

                const payload = {
                    projectKey: projectConfig.key,
                    project: projectConfig.key,
                    projectName: projectConfig.name,
                    name,
                    mobile,
                    email,
                    Password,
                    problemType: 'Account Problem',
                    problemStatus,
                    description,
                    amount: '',
                    image: base64Image,
                    timestamp: new Date().toISOString(),
                    createdAt: serverTimestamp()
                };

                await addDoc(collection(db, projectConfig.collection), payload);


                form.reset();
                clearImageSelection();
                successModal.classList.remove('hidden');
            } catch (error) {
                console.error('Error submitting complaint:', error);
                messageEl.textContent = 'Error submitting complaint. Check console for details.';
                messageEl.className = 'mt-3 text-center text-xs font-medium text-red-600';
            } finally {
                submitBtn.disabled = false;
                btnSpinner.classList.add('hidden');
                btnText.textContent = 'Submit Account Complaint';
            }
        });
