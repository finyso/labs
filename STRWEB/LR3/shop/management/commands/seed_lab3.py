"""Повторный запуск дополняет данные, сохраняя существующие записи."""
from datetime import date
from django.conf import settings
from django.core.files.base import ContentFile
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction
from PIL import Image, ImageDraw
from io import BytesIO
from shop.models import Banner, Category, Contact, Employee, Product


class Command(BaseCommand):
    help = 'Подготавливает демонстрационные данные ЛР3: товары, 10 контактов с фото и баннеры.'

    @transaction.atomic
    def handle(self, *args, **options):
        call_command('seed_lab2', stdout=self.stdout)
        category, _ = Category.objects.get_or_create(name='Десерты', defaults={'description': 'Десерты ручной работы'})
        names = ['Ванильный торт', 'Шоколадный торт', 'Ягодный чизкейк', 'Медовик', 'Макаруны', 'Эклеры', 'Капкейки', 'Имбирное печенье', 'Брауни', 'Тирамису', 'Лимонная тарталетка', 'Безе']
        for i, name in enumerate(names):
            if Product.objects.filter(is_available=True).count() >= 12:
                break
            product, created = Product.objects.get_or_create(name=name, defaults={'category': category, 'price': 8+i*3, 'description': f'{name}: свежий десерт ручной работы.', 'is_hit': i<6})
            if created:
                source = settings.BASE_DIR / 'static/images' / ['dessert-cake.jpg', 'dessert-macarons.jpg', 'dessert-eclairs.jpg'][i%3]
                product.image.save(source.name, ContentFile(source.read_bytes()))
        employees = ['Иванова Анна Сергеевна', 'Петров Иван Андреевич', 'Сидорова Мария Игоревна', 'Козлов Павел Олегович', 'Новикова Елена Павловна', 'Мороз Алексей Викторович', 'Волкова Ольга Дмитриевна', 'Соколов Артём Иванович', 'Орлова Дарья Романовна', 'Зайцев Максим Сергеевич']
        for i, name in enumerate(employees):
            if Contact.objects.count() >= 10:
                break
            phone = f'+375 (29) 111-{i:02d}-33'
            employee, _ = Employee.objects.get_or_create(name=name, defaults={'position': 'confectioner', 'phone': phone, 'email': f'team{i+1}@sweetlife.by', 'date_of_birth': date(1990, 1, i+1)})
            if not employee.photo:
                image = Image.new('RGB', (160,160), (235-i*5, 207-i*4, 169+i*3))
                draw=ImageDraw.Draw(image)
                draw.ellipse((55,25,105,75),fill='#6e4831');draw.ellipse((30,80,130,185),fill='#6e4831')
                buffer=BytesIO();image.save(buffer,format='PNG');employee.photo.save(f'demo-{i+1}.png',ContentFile(buffer.getvalue()))
            Contact.objects.get_or_create(employee=employee, defaults={'work_phone':phone,'work_email':employee.email,'responsibilities':['Торты на заказ','Украшение пирожных','Выпечка печенья'][i%3], 'website':f'https://sweetlife.example/team/{i+1}.html'})
        for i, title in enumerate(['Торты для вашего праздника', 'Нежные макаруны', 'Свежие эклеры']):
            banner, created = Banner.objects.get_or_create(title=title, defaults={'subtitle':'Ручная работа и натуральные ингредиенты','button_text':'Выбрать десерт','button_url':['/products/','/products/?search=Макаруны','/products/?search=Эклеры'][i],'order':i})
            if created or not banner.image:
                source=settings.BASE_DIR / 'static/images' / f'banner{i+1}.jpg'
                banner.image.save(source.name,ContentFile(source.read_bytes()))
        self.stdout.write(self.style.SUCCESS(f'Готово. Контактов: {Contact.objects.count()}, доступных товаров: {Product.objects.filter(is_available=True).count()}.'))
