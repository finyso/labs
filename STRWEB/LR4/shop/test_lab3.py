from io import BytesIO
from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase
from PIL import Image
from .lab3_views import valid_phone, valid_url
from .models import Category, Contact, Product, CompanyInfo


class Lab3Tests(TestCase):
    def test_validation_examples(self):
        for phone in ['80291112233', '8 (029) 1112233', '+375 (29) 111-22-33', '+375 (29) 111 22 33']:
            self.assertTrue(valid_phone(phone), phone)
        for phone in ['123', '+375 29 11122334', '8 (029 1112233', '+375 (29) abc2233']:
            self.assertFalse(valid_phone(phone), phone)
        self.assertTrue(valid_url('http://site.ru/index.php'))
        self.assertTrue(valid_url('https://site.ru/index.html'))
        for url in ['http://site.com', 'site.ru/index.php', 'javascript:alert(1)', 'http://site.ru/index.php?q=1']:
            self.assertFalse(valid_url(url), url)

    def test_pages_and_catalog_pagination(self):
        category = Category.objects.create(name='Торты')
        Product.objects.bulk_create([Product(name=f'Торт {i}', category=category, price=10, description='Торт') for i in range(10)])
        for url in ['/team/', '/lab3/']:
            self.assertEqual(self.client.get(url).status_code, 200)
        response = self.client.get('/products/')
        self.assertEqual(len(response.context['products']), 3)
        self.assertEqual(response.context['paginator'].num_pages, 4)
        self.assertEqual(len(self.client.get('/products/?page=4').context['products']), 1)
        self.assertEqual(len(self.client.get('/products/?per_page=2').context['products']), 2)
        self.assertEqual(len(self.client.get('/products/?per_page=100').context['products']), 3)

    def test_contacts_create_and_validation(self):
        self.assertEqual(self.client.post('/api/contacts/').status_code, 403)
        staff=User.objects.create_user('staff3', is_staff=True)
        self.client.force_login(staff)
        self.assertEqual(self.client.post('/api/contacts/', {}).status_code,400)
        image=BytesIO(); Image.new('RGB',(20,20)).save(image,format='PNG')
        data={'name':'Тестовый Сотрудник', 'phone':'8 (029) 1112233', 'email':'staff@example.com', 'responsibilities':'Печенье', 'website':'https://example.com/staff.html', 'photo':SimpleUploadedFile('photo.png',image.getvalue(),content_type='image/png')}
        # Хранилище в памяти, чтобы тест не оставлял файлов в media.
        with self.settings(STORAGES={'default':{'BACKEND':'django.core.files.storage.InMemoryStorage'},'staticfiles':{'BACKEND':'django.contrib.staticfiles.storage.StaticFilesStorage'}}):
            response=self.client.post('/api/contacts/',data)
        self.assertEqual(response.status_code,201,response.content)
        self.assertEqual(Contact.objects.count(),1)
        self.assertEqual(self.client.get('/api/contacts/').json()['contacts'][0]['name'],data['name'])

    def test_slider_settings_permission_and_bounds(self):
        self.assertEqual(self.client.post('/api/slider-settings/',{'delay':8}).status_code,403)
        self.client.force_login(User.objects.create_user('admin3',is_staff=True))
        for delay in ['bad',0,61,'2.5']:
            self.assertEqual(self.client.post('/api/slider-settings/',{'delay':delay}).status_code,400)
        self.assertEqual(self.client.post('/api/slider-settings/',{'delay':8}).json(),{'delay':8})
        self.assertEqual(CompanyInfo.objects.get(key='slider_delay').value,'8')

    def test_contact_post_requires_csrf(self):
        from django.test import Client
        client=Client(enforce_csrf_checks=True)
        client.force_login(User.objects.create_user('csrfstaff',is_staff=True))
        self.assertEqual(client.post('/api/contacts/').status_code,403)
